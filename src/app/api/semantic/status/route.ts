import { json } from '@/server/guard'
import { isSemanticEnabled } from '@/server/semantic/embeddings'
import { noStore } from '@/server/semantic/http'
import { getEpisodeStore, isArchiveEnabled } from '@/server/semantic/runtime'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/** Yönetici için durum: { enabled, mode, total, embedded, pending, lastRunAt, lastError }. Gizli bilgi içermez. */
export async function GET() {
  if (!isArchiveEnabled()) {
    return json({ enabled: false, mode: null, total: 0, embedded: 0, pending: 0, lastRunAt: null, lastError: null }, 200, noStore)
  }
  try {
    return json(await (await getEpisodeStore()).status(), 200, noStore)
  } catch (error) {
    console.error('[semantic] durum okunamadı:', error instanceof Error ? error.message : error)
    return json({ enabled: isSemanticEnabled(), mode: null, error: 'Veritabanına ulaşılamadı.' }, 500, noStore)
  }
}
