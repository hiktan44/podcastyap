// SUNUCU TARAFI: Bölüm arşivinin ve anlamsal aramanın açık/kapalı durumu, tekil depo ve arka plan işçisi.
// Kural: EMBEDDING_API_KEY yoksa her şey eskisi gibi; arşiv, yeni sayfalar ve işçi devreye girmez.

import { archivePool, isVideoDatabaseConfigured } from '@/server/db'
import { EpisodeStore, type SqlClient } from '@/server/episodes'
import { isSemanticEnabled } from '@/server/semantic/embeddings'
import { isAuthConfigured } from '@/server/session'

/**
 * Bölüm arşivi (kaydetme, "Bölümlerim", bölüm sayfası) açık mı: veritabanı + giriş sistemi + embedding anahtarı.
 * Arşivi anahtar olmadan da açmak için PODCAST_ARCHIVE_ENABLED=true (o zaman arama klasik aramaya düşer).
 */
export function isArchiveEnabled(): boolean {
  return isVideoDatabaseConfigured() && isAuthConfigured() &&
    (isSemanticEnabled() || process.env.PODCAST_ARCHIVE_ENABLED === 'true')
}

// Next.js açılış kancasını ve API uçlarını ayrı paketlerde derler; depo ve işçi bayrağı süreç genelinde
// tek olsun diye globalThis üzerinde tutulur (durum ucu işçinin son çalışmasını görebilsin).
const shared = globalThis as typeof globalThis & {
  __podcastyapSemantic?: { store?: EpisodeStore; workerStarted?: boolean }
}
const state = (shared.__podcastyapSemantic ??= {})

export async function getEpisodeStore(): Promise<EpisodeStore> {
  if (state.store) return state.store
  const pool = await archivePool()
  const client: SqlClient = {
    query: async <T,>(text: string, params?: unknown[]) => ({ rows: (await pool.query(text, params)).rows as T[] }),
  }
  state.store ??= new EpisodeStore(client)
  return state.store
}

/** Yeni/güncellenen bölümün vektörlerini kaydı bekletmeden üretir. */
export function scheduleIndex(id: string): void {
  if (!isSemanticEnabled()) return
  void getEpisodeStore()
    .then((s) => s.indexEpisode(id))
    .catch((error) => console.warn('[semantic] bölüm vektörü üretilemedi:', error instanceof Error ? error.message.slice(0, 200) : error))
}

/** Açılıştan ~30 sn sonra ve saatte bir eksik vektörleri tamamlar. Açılışı asla bekletmez. */
export function startSemanticWorker(): void {
  if (state.workerStarted || !isArchiveEnabled() || !isSemanticEnabled()) return
  state.workerStarted = true
  const run = async () => {
    try {
      const s = await getEpisodeStore()
      const result = await s.backfill()
      console.log(`[semantic] tarama bitti: ${result.episodes} bölüm, ${result.chunks} parça işlendi`)
    } catch (error) {
      console.warn('[semantic] arka plan işi hata verdi:', error instanceof Error ? error.message.slice(0, 200) : error)
    }
  }
  setTimeout(run, 30_000).unref?.()
  setInterval(run, 60 * 60_000).unref?.()
  console.log('[semantic] bölüm içi anlamsal arama etkin; arka plan işçisi 30 sn sonra başlayacak')
}
