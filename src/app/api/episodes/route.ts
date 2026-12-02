import { NextRequest } from 'next/server'
import { validateEpisodeInput } from '@/server/episodes'
import { clientIp, HOUR_MS, isSameOrigin, json, RateLimiter, rateLimitedResponse, readJsonBody, takeAll } from '@/server/guard'
import { archiveGate, noStore } from '@/server/semantic/http'
import { getEpisodeStore, scheduleIndex } from '@/server/semantic/runtime'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const creates = new RateLimiter(30, 600, HOUR_MS)

/** Kullanıcının kayıtlı bölümleri. */
export async function GET(req: NextRequest) {
  const gate = archiveGate(req)
  if ('response' in gate) return gate.response
  try {
    const store = await getEpisodeStore()
    return json({ episodes: await store.listEpisodes(gate.user.id) }, 200, noStore)
  } catch (error) {
    console.error('[episodes] liste okunamadı:', error instanceof Error ? error.message : error)
    return json({ error: 'Bölümler şu anda okunamıyor.' }, 500, noStore)
  }
}

/** Yeni bölüm kaydı (ses ayrıca /api/episodes/:id/audio?part=N ile parça parça yüklenir). */
export async function POST(req: NextRequest) {
  if (!isSameOrigin(req)) return json({ error: 'İzin verilmeyen kaynak.' }, 403, noStore)
  const gate = archiveGate(req)
  if ('response' in gate) return gate.response
  if (!takeAll(clientIp(req), [[creates, 1]])) return rateLimitedResponse(600)
  const body = await readJsonBody(req, 3 * 1024 * 1024)
  if (!body.ok) return body.response
  const input = validateEpisodeInput(body.body)
  if (!input.ok) return json({ error: input.error }, 422, noStore)
  try {
    const store = await getEpisodeStore()
    const created = await store.createEpisode(gate.user.id, input.value)
    if ('error' in created) return json({ error: created.error }, 409, noStore)
    scheduleIndex(created.id)
    return json({ id: created.id }, 201, noStore)
  } catch (error) {
    console.error('[episodes] bölüm kaydedilemedi:', error instanceof Error ? error.message : error)
    return json({ error: 'Bölüm kaydedilemedi. Biraz sonra yeniden dene.' }, 500, noStore)
  }
}
