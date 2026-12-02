import { NextRequest } from 'next/server'
import { isSameOrigin, json } from '@/server/guard'
import { archiveGate, noStore } from '@/server/semantic/http'
import { getEpisodeStore } from '@/server/semantic/runtime'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

type Context = { params: Promise<{ id: string }> }

export async function GET(req: NextRequest, { params }: Context) {
  const gate = archiveGate(req)
  if ('response' in gate) return gate.response
  const { id } = await params
  try {
    const episode = await (await getEpisodeStore()).getEpisode(gate.user.id, id)
    return episode ? json({ episode }, 200, noStore) : json({ error: 'Bölüm bulunamadı.' }, 404, noStore)
  } catch (error) {
    console.error('[episodes] bölüm okunamadı:', error instanceof Error ? error.message : error)
    return json({ error: 'Bölüm şu anda okunamıyor.' }, 500, noStore)
  }
}

export async function DELETE(req: NextRequest, { params }: Context) {
  if (!isSameOrigin(req)) return json({ error: 'İzin verilmeyen kaynak.' }, 403, noStore)
  const gate = archiveGate(req)
  if ('response' in gate) return gate.response
  const { id } = await params
  try {
    const deleted = await (await getEpisodeStore()).deleteEpisode(gate.user.id, id)
    return deleted ? json({ ok: true }, 200, noStore) : json({ error: 'Bölüm bulunamadı.' }, 404, noStore)
  } catch (error) {
    console.error('[episodes] bölüm silinemedi:', error instanceof Error ? error.message : error)
    return json({ error: 'Bölüm silinemedi.' }, 500, noStore)
  }
}
