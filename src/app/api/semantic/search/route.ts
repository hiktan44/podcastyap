import { NextRequest } from 'next/server'
import { clientIp, json, RateLimiter, rateLimitedResponse, readJsonBody, takeAll } from '@/server/guard'
import { isSemanticEnabled } from '@/server/semantic/embeddings'
import { archiveGate, noStore } from '@/server/semantic/http'
import { getEpisodeStore } from '@/server/semantic/runtime'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

// IP başına dakikada 30 arama; toplamda dakikada 600.
const searches = new RateLimiter(30, 600, 60_000)

/**
 * "Hangi bölümde X konuşuldu?" Gövde: { query: string, limit?: number }.
 * Yanıt: { results: [{ id, title, score, durationSeconds, moments: [{ start, end, text, score, segment }] }], mode, fallback, match }.
 * Embedding servisine ulaşılamazsa ya da anlamca yeterince yakın an yoksa kelime aramasına düşer (match: 'keyword').
 */
export async function POST(req: NextRequest) {
  if (!isSemanticEnabled()) return json({ error: 'Akıllı arama henüz etkin değil.' }, 503, noStore)
  const gate = archiveGate(req)
  if ('response' in gate) return gate.response
  const body = await readJsonBody(req, 16 * 1024)
  if (!body.ok) return body.response
  const input = (body.body ?? {}) as { query?: unknown; limit?: unknown }
  const query = typeof input.query === 'string' ? input.query.replace(/\s+/g, ' ').trim().slice(0, 500) : ''
  if (!query) return json({ error: 'Aramak için bir konu ya da soru yaz.' }, 400, noStore)
  const limit = Math.min(20, Math.max(1, Number(input.limit) || 8))
  if (!takeAll(clientIp(req), [[searches, 1]])) return rateLimitedResponse(60)

  let store
  try {
    store = await getEpisodeStore()
  } catch (error) {
    console.error('[semantic] veritabanına ulaşılamadı:', error instanceof Error ? error.message : error)
    return json({ error: 'Arama şu anda yapılamıyor.' }, 500, noStore)
  }
  const mode = await store.mode()
  try {
    const results = await store.semanticSearch(gate.user.id, query, limit)
    if (results.length > 0) return json({ results, mode, fallback: false, match: 'semantic' }, 200, noStore)
    return json({ results: await store.classicSearch(gate.user.id, query, limit), mode, fallback: false, match: 'keyword' }, 200, noStore)
  } catch (error) {
    console.warn('[semantic] anlamsal arama yapılamadı, kelime aramasına düşülüyor:', error instanceof Error ? error.message.slice(0, 200) : error)
    return json({ results: await store.classicSearch(gate.user.id, query, limit), mode, fallback: true, match: 'keyword' }, 200, noStore)
  }
}
