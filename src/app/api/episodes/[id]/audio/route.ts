import { NextRequest, NextResponse } from 'next/server'
import { AUDIO_PART_BYTES } from '@/server/episodes'
import { clientIp, HOUR_MS, isSameOrigin, json, RateLimiter, rateLimitedResponse, readBytesBody, takeAll } from '@/server/guard'
import { archiveGate, noStore } from '@/server/semantic/http'
import { getEpisodeStore } from '@/server/semantic/runtime'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

type Context = { params: Promise<{ id: string }> }
const uploads = new RateLimiter(400, 4000, HOUR_MS)
const MAX_RANGE = 2 * AUDIO_PART_BYTES

/** Ses kaydını Range destekli verir: oynatıcı istenen saniyeye atlayabilsin. */
export async function GET(req: NextRequest, { params }: Context) {
  const gate = archiveGate(req)
  if ('response' in gate) return gate.response
  const { id } = await params
  const store = await getEpisodeStore()
  const info = await store.audioInfo(gate.user.id, id).catch(() => null)
  if (!info) return json({ error: 'Ses kaydı bulunamadı.' }, 404, noStore)

  const headers: Record<string, string> = {
    'Content-Type': info.mime,
    'Accept-Ranges': 'bytes',
    'Cache-Control': 'private, max-age=3600',
  }
  const range = /^bytes=(\d*)-(\d*)$/.exec(req.headers.get('range') ?? '')
  if (range && (range[1] || range[2])) {
    let start: number
    let end: number
    if (range[1]) {
      start = Number(range[1])
      end = range[2] ? Math.min(Number(range[2]), info.bytes - 1) : info.bytes - 1
    } else {
      start = Math.max(0, info.bytes - Number(range[2]))
      end = info.bytes - 1
    }
    if (start >= info.bytes || end < start) {
      return new NextResponse(null, { status: 416, headers: { ...headers, 'Content-Range': `bytes */${info.bytes}` } })
    }
    end = Math.min(end, start + MAX_RANGE - 1)
    const body = await store.readAudio(id, start, end)
    return new NextResponse(body as BodyInit, {
      status: 206,
      headers: { ...headers, 'Content-Length': String(body.length), 'Content-Range': `bytes ${start}-${end}/${info.bytes}` },
    })
  }

  let part = 0
  const parts = Math.ceil(info.bytes / AUDIO_PART_BYTES)
  const stream = new ReadableStream<Uint8Array>({
    async pull(controller) {
      if (part >= parts) return controller.close()
      const start = part * AUDIO_PART_BYTES
      const end = Math.min(info.bytes, start + AUDIO_PART_BYTES) - 1
      part++
      try {
        controller.enqueue(await store.readAudio(id, start, end))
      } catch (error) {
        controller.error(error)
      }
    },
  })
  return new NextResponse(stream, { status: 200, headers: { ...headers, 'Content-Length': String(info.bytes) } })
}

/** Ses kaydını 4 MB'lık parçalar hâlinde yükler: PUT ?part=0, 1, 2 ... */
export async function PUT(req: NextRequest, { params }: Context) {
  if (!isSameOrigin(req)) return json({ error: 'İzin verilmeyen kaynak.' }, 403, noStore)
  const gate = archiveGate(req)
  if ('response' in gate) return gate.response
  if (!takeAll(clientIp(req), [[uploads, 1]])) return rateLimitedResponse(600)
  const part = Number(req.nextUrl.searchParams.get('part'))
  if (!Number.isInteger(part) || part < 0) return json({ error: 'Parça numarası geçersiz.' }, 400, noStore)
  const read = await readBytesBody(req, AUDIO_PART_BYTES)
  if (!read.ok) return read.response
  const { id } = await params
  try {
    const result = await (await getEpisodeStore()).putAudioPart(gate.user.id, id, part, read.bytes)
    return result.ok ? json({ ready: result.ready }, 200, noStore) : json({ error: result.error }, result.status, noStore)
  } catch (error) {
    console.error('[episodes] ses parçası yazılamadı:', error instanceof Error ? error.message : error)
    return json({ error: 'Ses kaydı yüklenemedi.' }, 500, noStore)
  }
}
