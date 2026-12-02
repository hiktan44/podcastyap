// Testler için ortak yardımcılar: pglite (canlı veritabanı yerine) ve kelime tabanlı sahte embedder.
import { PGlite } from '@electric-sql/pglite'
import type { Embedder, SqlClient } from '@/server/episodes'

export async function memoryDb(withVector: boolean): Promise<{ sql: SqlClient; close: () => Promise<void> }> {
  let db: PGlite
  if (withVector) {
    const { vector } = await import('@electric-sql/pglite-pgvector')
    db = new PGlite({ extensions: { vector } })
  } else {
    db = new PGlite()
  }
  return {
    sql: { query: async <T,>(text: string, params?: unknown[]) => ({ rows: (await db.query<T>(text, params)).rows }) },
    close: () => db.close(),
  }
}

/** Her kelimeyi sabit bir boyuta katlayan, belirlenimci sahte embedder (ağ çağrısı yok). */
export const fakeEmbedder: Embedder = async (inputs) => inputs.map((input) => {
  const v = new Array(768).fill(0)
  for (const word of input.toLocaleLowerCase('tr').split(/[^\p{L}\p{N}]+/u).filter((w) => w.length > 3)) {
    let h = 0
    for (const ch of word) h = (h * 31 + ch.codePointAt(0)!) >>> 0
    v[h % 768] += 1
  }
  return v.some((x) => x) ? v : v.map((_, i) => (i === 0 ? 1 : 0))
})

export const SCRIPTS = {
  ekonomi: `Erkek: Bugün enflasyon ve faiz kararlarını konuşacağız.
Kadın: Merkez bankasının faiz artırımı kredi kartı borçlarını nasıl etkiler?
Erkek: Faiz yükselince kredi maliyeti artar, tüketim yavaşlar.
Kadın: Peki döviz kuru tarafında ne bekliyoruz?
Erkek: Kur oynaklığı ihracatçıları doğrudan ilgilendiriyor.`,
  futbol: `Kadın: Hafta sonu derbi maçı vardı, penaltı kararı çok tartışıldı.
Erkek: Hakem VAR incelemesinden sonra penaltıyı verdi.
Kadın: Teknik direktör maç sonunda kadro tercihlerini savundu.
Erkek: Transfer döneminde forvet takviyesi şart görünüyor.`,
  saglik: `Erkek: Uyku düzeni bağışıklık sistemini nasıl etkiliyor?
Kadın: Yetişkinler için yedi ila dokuz saat uyku öneriliyor.
Erkek: Ekran ışığı melatonin salgısını baskılıyor mu?
Kadın: Evet, yatmadan önce telefonu bırakmak uykuya dalmayı kolaylaştırıyor.`,
}
