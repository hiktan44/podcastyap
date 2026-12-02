import { test } from 'node:test'
import assert from 'node:assert/strict'
import { buildEpisodeTimeline } from '@/lib/episode-timeline'
import { AUDIO_PART_BYTES, EpisodeStore } from '@/server/episodes'
import { fakeEmbedder, memoryDb, SCRIPTS } from './helpers'

process.env.EMBEDDING_API_KEY ||= 'test-anahtari'
process.env.SEMANTIC_MIN_SCORE = '0.05' // sahte embedder'ın skorları gerçek modelden düşüktür
process.env.SEMANTIC_SIMILAR_MIN = '0'

function input(title: string, script: string, durationSeconds = 60, audioBytes = 0) {
  const { segments, timing } = buildEpisodeTimeline(script, durationSeconds)
  return { title, script, segments, timing, durationSeconds, audioMime: audioBytes ? 'audio/wav' : null, audioBytes }
}

for (const withVector of [false, true]) {
  const label = withVector ? 'pgvector' : 'dizi'
  test(`bölüm arşivi ve anlamsal arama (${label} modu)`, async () => {
    const { sql, close } = await memoryDb(withVector)
    try {
      const store = new EpisodeStore(sql, fakeEmbedder)
      assert.equal(await store.mode(), withVector ? 'pgvector' : 'array')
      assert.equal(await store.mode(), withVector ? 'pgvector' : 'array') // idempotent

      const audioBytes = AUDIO_PART_BYTES + 1000
      const eko = await store.createEpisode('u1', input('Ekonomi gündemi', SCRIPTS.ekonomi, 120, audioBytes))
      const fut = await store.createEpisode('u1', input('Derbi değerlendirmesi', SCRIPTS.futbol))
      const sag = await store.createEpisode('u1', input('Uyku ve sağlık', SCRIPTS.saglik))
      const baska = await store.createEpisode('u2', input('Başkasının ekonomi bölümü', SCRIPTS.ekonomi))
      assert.ok('id' in eko && 'id' in fut && 'id' in sag && 'id' in baska)

      // Ses: parça parça yükleme ve aralık okuma
      const audio = new Uint8Array(audioBytes).map((_, i) => i % 251)
      assert.equal((await store.putAudioPart('u2', eko.id, 0, audio.subarray(0, AUDIO_PART_BYTES))).ok, false, 'başkasının bölümüne yazılamaz')
      assert.deepEqual(await store.putAudioPart('u1', eko.id, 0, audio.subarray(0, AUDIO_PART_BYTES)), { ok: true, ready: false })
      assert.equal((await store.putAudioPart('u1', eko.id, 1, audio.subarray(0, 10))).ok, false, 'yanlış boyut reddedilir')
      assert.deepEqual(await store.putAudioPart('u1', eko.id, 1, audio.subarray(AUDIO_PART_BYTES)), { ok: true, ready: true })
      assert.deepEqual(await store.audioInfo('u1', eko.id), { mime: 'audio/wav', bytes: audioBytes })
      assert.equal((await store.getEpisode('u1', fut.id))!.audioReady, false, 'sesi olmayan bölüm oynatılabilir sayılmaz')
      assert.equal((await store.getEpisode('u1', eko.id))!.audioReady, true)
      assert.equal(await store.audioInfo('u2', eko.id), null)
      const slice = await store.readAudio(eko.id, AUDIO_PART_BYTES - 5, AUDIO_PART_BYTES + 4)
      assert.deepEqual([...slice], [...audio.subarray(AUDIO_PART_BYTES - 5, AUDIO_PART_BYTES + 5)])

      // Durum: henüz vektör yok
      assert.equal((await store.status()).pending, 4)
      const run = await store.backfill()
      assert.equal(run.episodes, 4)
      const status = await store.status()
      assert.equal(status.pending, 0)
      assert.equal(status.mode, withVector ? 'pgvector' : 'array')
      assert.equal((await store.backfill()).episodes, 0, 'değişmeyen içerik yeniden işlenmez')

      // Arama yalnız kullanıcının kendi bölümlerinde ve zaman damgalı
      const results = await store.semanticSearch('u1', 'faiz kredi kartı borçları', 5)
      assert.equal(results[0].id, eko.id)
      assert.ok(results.every((r) => r.id !== baska.id))
      assert.ok(results[0].moments.length >= 1 && results[0].moments[0].start >= 0)
      // An, pencerenin içinde sorgu kelimelerinin geçtiği konuşmaya kaydırılır.
      const ekoSegments = (await store.getEpisode('u1', eko.id))!.segments
      assert.equal(results[0].moments[0].start, ekoSegments[1].start)
      assert.match(results[0].moments[0].text, /kredi kartı/)

      const classic = await store.classicSearch('u1', 'PENALTI kararı')
      assert.equal(classic[0].id, fut.id)
      assert.ok(classic[0].moments[0].text.includes('penaltı'))
      assert.equal(classic[0].moments[0].start, (await store.getEpisode('u1', fut.id))!.segments[0].start)

      const similar = await store.similarEpisodes('u1', eko.id, 5)
      assert.equal(similar.length, 2)
      assert.ok(similar.every((r) => r.id !== eko.id && r.id !== baska.id))

      assert.equal((await store.listEpisodes('u1')).length, 3)
      assert.equal(await store.getEpisode('u2', eko.id), null)
      assert.equal(await store.deleteEpisode('u2', eko.id), false)
      assert.equal(await store.deleteEpisode('u1', eko.id), true)
      const left = await sql.query<{ n: number }>("SELECT count(*)::int AS n FROM semantic_embeddings WHERE entity_id = $1", [eko.id])
      assert.equal(left.rows[0].n, 0)
      const audioLeft = await sql.query<{ n: number }>('SELECT count(*)::int AS n FROM podcast_episode_audio')
      assert.equal(audioLeft.rows[0].n, 0)
    } finally {
      await close()
    }
  })
}

test('embedding servisi hata verirse bölüm hata notuyla kalır, işçi çökmez', async () => {
  const { sql, close } = await memoryDb(false)
  try {
    const store = new EpisodeStore(sql, async () => { throw new Error('HTTP 503') })
    const created = await store.createEpisode('u1', input('Ekonomi', SCRIPTS.ekonomi))
    assert.ok('id' in created)
    const run = await store.backfill()
    assert.equal(run.episodes, 0)
    const status = await store.status()
    assert.equal(status.pending, 1)
    assert.match(status.lastError ?? '', /503/)
    // Klasik arama yine çalışır
    assert.equal((await store.classicSearch('u1', 'döviz kuru'))[0].id, created.id)
  } finally {
    await close()
  }
})
