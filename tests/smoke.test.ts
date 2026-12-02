// Gerçek Gemini Embedding 2 çağrısıyla duman testi. EMBEDDING_API_KEY yoksa atlanır.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { buildEpisodeTimeline } from '@/lib/episode-timeline'
import { EpisodeStore } from '@/server/episodes'
import { cosine, embed, isSemanticEnabled } from '@/server/semantic/embeddings'
import { memoryDb, SCRIPTS } from './helpers'

const skip = !isSemanticEnabled() && 'EMBEDDING_API_KEY tanımlı değil'

test('gerçek embedding: boyut 768, normalize, anlamsal sıralama', { skip }, async () => {
  const [a, b, c] = await embed(['faiz artışı kredi borçlarını büyütür', 'merkez bankası politika faizini yükseltti', 'derbide penaltı kararı tartışıldı'])
  assert.equal(a.length, 768)
  assert.ok(Math.abs(Math.hypot(...a) - 1) < 1e-6)
  console.log('faiz~merkez', cosine(a, b).toFixed(3), 'faiz~derbi', cosine(a, c).toFixed(3))
  assert.ok(cosine(a, b) > cosine(a, c))
})

test('gerçek embedding: "hangi bölümde konuşuldu" doğru bölüm ve zaman damgası', { skip }, async () => {
  const { sql, close } = await memoryDb(false)
  try {
    const store = new EpisodeStore(sql)
    const ids: Record<string, string> = {}
    const scripts = { ...SCRIPTS, borsa: `Erkek: Borsa İstanbul bu hafta bankacılık hisseleriyle yükseldi.\nKadın: Yatırımcılar faiz indirimi beklentisini fiyatlıyor.\nErkek: Dolar endeksi ve tahvil faizleri de izleniyor.` }
    for (const [key, script] of Object.entries(scripts)) {
      const { segments, timing } = buildEpisodeTimeline(script, 90)
      const created = await store.createEpisode('u1', { title: `Bölüm ${key}`, script, segments, timing, durationSeconds: 90, audioMime: null, audioBytes: 0 })
      assert.ok('id' in created)
      ids[key] = created.id
    }
    const run = await store.backfill()
    assert.equal(run.episodes, 4)
    for (const [query, key] of [
      ['hakem kararları ve VAR', 'futbol'],
      ['telefon kullanmak uykuyu bozar mı', 'saglik'],
      ['kur artışı ihracatı nasıl etkiler', 'ekonomi'],
    ] as const) {
      const results = await store.semanticSearch('u1', query, 5)
      console.log(query, '=>', results.map((r) => `${r.title} ${r.score.toFixed(3)} @${r.moments[0]?.start}s`).join(' | '))
      assert.equal(results[0]?.id, ids[key])
    }
    const similar = await store.similarEpisodes('u1', ids.ekonomi, 3)
    console.log('benzer(ekonomi):', similar.map((r) => `${r.title} ${r.score.toFixed(3)}`).join(' | '))
    assert.equal(similar[0]?.id, ids.borsa, 'ekonomi bölümüne en benzer bölüm piyasa bölümü olmalı')
    assert.ok(similar.every((r) => r.id !== ids.saglik), 'ilgisiz sağlık bölümü benzer sayılmamalı')
    const none = await store.semanticSearch('u1', 'yemek tarifi', 5)
    assert.equal(none.length, 0, 'ilgisiz sorgu sonuç döndürmemeli')
  } finally {
    await close()
  }
})
