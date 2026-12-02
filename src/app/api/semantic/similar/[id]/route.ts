import { NextRequest } from 'next/server'
import { json } from '@/server/guard'
import { isSemanticEnabled } from '@/server/semantic/embeddings'
import { archiveGate, noStore } from '@/server/semantic/http'
import { getEpisodeStore } from '@/server/semantic/runtime'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/** Bölüm sayfasındaki "Benzer bölümler": kullanıcının kendi bölümleri arasından. */
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  if (!isSemanticEnabled()) return json({ error: 'Akıllı arama henüz etkin değil.' }, 503, noStore)
  const gate = archiveGate(req)
  if ('response' in gate) return gate.response
  const { id } = await params
  const limit = Math.min(12, Math.max(1, Number(req.nextUrl.searchParams.get('limit')) || 4))
  try {
    const results = await (await getEpisodeStore()).similarEpisodes(gate.user.id, id, limit)
    return json({ results }, 200, noStore)
  } catch (error) {
    console.warn('[semantic] benzer bölümler okunamadı:', error instanceof Error ? error.message.slice(0, 200) : error)
    return json({ results: [], fallback: true }, 200, noStore)
  }
}
