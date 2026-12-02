import { test } from 'node:test'
import assert from 'node:assert/strict'
import { buildEpisodeTimeline, chunkSegments, formatTimestamp } from '@/lib/episode-timeline'
import { cosine, l2normalize } from '@/server/semantic/embeddings'
import { foldText, groupMoments, validateEpisodeInput } from '@/server/episodes'
import { SCRIPTS } from './helpers'

test('l2normalize birim vektör üretir, kosinüs doğru', () => {
  const v = l2normalize([3, 4])
  assert.ok(Math.abs(v[0] - 0.6) < 1e-9 && Math.abs(v[1] - 0.8) < 1e-9)
  assert.equal(cosine([1, 0], [1, 0]), 1)
  assert.ok(Math.abs(cosine([1, 0], [0, 1])) < 1e-12)
  assert.ok(Math.abs(cosine([1, 1], [-1, -1]) + 1) < 1e-12)
  assert.deepEqual(l2normalize([0, 0]), [0, 0])
})

test('zaman çizelgesi: Gemini bayt sınırlarıyla kesin zaman damgası', () => {
  // ekonomi: 5 konuşma, her biri ayrı konuşmacı grubu; 48000 bayt/sn (24 kHz, 16 bit, mono)
  const runs = [
    { speaker: 'male' as const, bytes: 48000 * 4 },
    { speaker: 'female' as const, bytes: 48000 * 6 },
    { speaker: 'male' as const, bytes: 48000 * 5 },
    { speaker: 'female' as const, bytes: 48000 * 3 },
    { speaker: 'male' as const, bytes: 48000 * 4 },
  ]
  const { segments, timing } = buildEpisodeTimeline(SCRIPTS.ekonomi, 22, runs, 48000)
  assert.equal(timing, 'exact')
  assert.deepEqual(segments.map((s) => s.start), [0, 4, 10, 15, 18])
  assert.equal(segments.at(-1)!.end, 22)
  assert.equal(segments[1].speaker, 'female')
})

test('zaman çizelgesi: bayt bilgisi eşleşmezse karakter oranıyla tahmin', () => {
  const { segments, timing } = buildEpisodeTimeline(SCRIPTS.futbol, 100, [{ speaker: 'male', bytes: 10 }], 48000)
  assert.equal(timing, 'estimated')
  assert.equal(segments.length, 4)
  assert.equal(segments[0].start, 0)
  assert.equal(segments.at(-1)!.end, 100)
  for (let i = 1; i < segments.length; i++) assert.ok(segments[i].start >= segments[i - 1].start)
})

test('parçalama: pencereler örtüşür ve başlangıç saniyesini taşır', () => {
  const segments = Array.from({ length: 30 }, (_, i) => ({
    speaker: (i % 2 ? 'female' : 'male') as 'male' | 'female', text: `Konuşma ${i} `.repeat(20), start: i * 10, end: i * 10 + 10,
  }))
  const chunks = chunkSegments(segments, 800)
  assert.ok(chunks.length > 3)
  assert.equal(chunks[0].start, 0)
  for (let i = 1; i < chunks.length; i++) {
    assert.ok(chunks[i].firstSegment < chunks[i - 1].firstSegment + 10)
    assert.equal(chunks[i].start, segments[chunks[i].firstSegment].start)
  }
  assert.equal(chunks.at(-1)!.end, 300)
})

test('zaman damgası biçimi', () => {
  assert.equal(formatTimestamp(0), '0:00')
  assert.equal(formatTimestamp(75.9), '1:15')
  assert.equal(formatTimestamp(3725), '1:02:05')
})

test('Türkçe sadeleştirme ve doğrulama', () => {
  assert.equal(foldText('İSTANBUL Işık Çağ'), 'istanbul isik cag')
  assert.equal(validateEpisodeInput({ title: '', script: 'x' }).ok, false)
  const ok = validateEpisodeInput({
    title: ' Deneme ', script: 'Erkek: merhaba', durationSeconds: 3, timing: 'exact', audioBytes: 0,
    segments: [{ speaker: 'male', text: 'merhaba', start: 0, end: 3 }],
  })
  assert.ok(ok.ok && ok.value.title === 'Deneme' && ok.value.audioMime === null)
  assert.equal(validateEpisodeInput({
    title: 'a', script: 'b', durationSeconds: 3, segments: [{ speaker: 'robot', text: 'x', start: 0, end: 1 }],
  }).ok, false)
})

test('anlar bölüm başına gruplanır, eşik altı atılır', () => {
  const row = (id: string, score: number, start: number) => ({
    entity_id: id, chunk_no: 0, content_preview: 'Erkek: metin', metadata: { start, end: start + 5, firstSegment: 1 },
    embedding: [], title: id, duration_seconds: 60, score,
  })
  const results = groupMoments([row('a', 0.8, 10), row('b', 0.75, 3), row('a', 0.76, 40), row('c', 0.6, 0)], 5, 0.5)
  assert.deepEqual(results.map((r) => r.id), ['a', 'b'])
  assert.deepEqual(results[0].moments.map((m) => m.start), [10, 40])
  assert.equal(results[0].moments[0].text, 'metin')
})
