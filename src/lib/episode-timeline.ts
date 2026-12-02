// Bölüm zaman çizelgesi: senaryonun her konuşma parçasının ses kaydında hangi saniyede başladığı.
// Gizli bilgi içermez; hem istemci (kaydederken) hem sunucu (doğrulama, arama parçaları) kullanır.

import { chunkTurns, parseDialogTurns, type Speaker } from '@/services/gemini-tts'
import type { PodcastAudioRun } from '@/lib/wav'

export interface EpisodeSegment {
  speaker: Speaker
  text: string
  /** Saniye cinsinden başlangıç ve bitiş. */
  start: number
  end: number
}

export type TimingKind = 'exact' | 'estimated'

const round = (value: number) => Math.round(value * 100) / 100

/** Bir grubun süresini parçalara karakter uzunluğu oranında paylaştırır. */
function spread(pieces: Array<{ speaker: Speaker; text: string }>, start: number, seconds: number): EpisodeSegment[] {
  const total = pieces.reduce((sum, piece) => sum + Math.max(1, piece.text.length), 0)
  let cursor = start
  return pieces.map((piece, index) => {
    const length = index === pieces.length - 1
      ? start + seconds - cursor
      : seconds * Math.max(1, piece.text.length) / total
    const segment = { speaker: piece.speaker, text: piece.text, start: round(cursor), end: round(cursor + length) }
    cursor += length
    return segment
  })
}

/**
 * Senaryodan zaman damgalı konuşma parçaları üretir.
 * Gemini seslendirmesinde sunucu her konuşmacı değişiminin bayt uzunluğunu (runs) döner; parçalar bu
 * sınırlara oturtulur ("exact": konuşmacı geçişlerinde kesin, bir konuşmanın içinde karakter oranıyla).
 * Bayt bilgisi yoksa ya da senaryoyla eşleşmezse toplam süre karakter oranıyla paylaştırılır ("estimated").
 */
export function buildEpisodeTimeline(
  script: string,
  durationSeconds: number,
  runs: PodcastAudioRun[] = [],
  bytesPerSecond = 0,
): { segments: EpisodeSegment[]; timing: TimingKind } {
  const turns = parseDialogTurns(script)
  if (turns.length === 0) return { segments: [], timing: 'estimated' }

  if (runs.length > 0 && bytesPerSecond > 0) {
    // Seslendirme isteklerinin aynısı: parçalar, her istekte art arda gelen aynı konuşmacı satırları tek grup.
    const groups: Array<Array<{ speaker: Speaker; text: string }>> = []
    for (const chunk of chunkTurns(turns)) {
      let last: Array<{ speaker: Speaker; text: string }> | undefined
      for (const piece of chunk) {
        if (last && last[0].speaker === piece.speaker) last.push(piece)
        else groups.push(last = [piece])
      }
    }
    if (groups.length === runs.length && groups.every((group, index) => group[0].speaker === runs[index].speaker)) {
      const segments: EpisodeSegment[] = []
      let cursor = 0
      groups.forEach((group, index) => {
        const seconds = runs[index].bytes / bytesPerSecond
        segments.push(...spread(group, cursor, seconds))
        cursor += seconds
      })
      return { segments, timing: 'exact' }
    }
  }

  const seconds = Number.isFinite(durationSeconds) && durationSeconds > 0 ? durationSeconds : 0
  return { segments: spread(turns, 0, seconds), timing: 'estimated' }
}

/** Saniyeyi "dd:ss" ya da "s:dd:ss" olarak yazar. */
export function formatTimestamp(totalSeconds: number): string {
  const value = Math.max(0, Math.floor(totalSeconds || 0))
  const hours = Math.floor(value / 3600)
  const minutes = Math.floor((value % 3600) / 60)
  const seconds = String(value % 60).padStart(2, '0')
  return hours > 0 ? `${hours}:${String(minutes).padStart(2, '0')}:${seconds}` : `${minutes}:${seconds}`
}

export interface TimedChunk {
  chunkNo: number
  text: string
  start: number
  end: number
  /** Parçanın ilk konuşma parçasının sırası (sayfada vurgulamak için). */
  firstSegment: number
}

/**
 * Konuşma parçalarını arama için yaklaşık `size` karakterlik (kısa pencere = daha isabetli zaman damgası), bir konuşma örtüşmeli pencerelere böler.
 * Her pencere kendi başlangıç saniyesini taşır.
 */
export function chunkSegments(segments: EpisodeSegment[], size = 1000, maxChunks = 600): TimedChunk[] {
  const chunks: TimedChunk[] = []
  let index = 0
  while (index < segments.length && chunks.length < maxChunks) {
    let text = ''
    let last = index
    while (last < segments.length) {
      // Konuşmacı etiketi eklenmez: her bölümde aynı olan "Erkek:/Kadın:" sözcükleri benzerliği şişirir.
      const line = segments[last].text
      if (text && text.length + line.length > size) break
      text += (text ? '\n' : '') + line
      last++
    }
    chunks.push({
      chunkNo: chunks.length,
      text: text.slice(0, 6000),
      start: segments[index].start,
      end: segments[last - 1].end,
      firstSegment: index,
    })
    if (last >= segments.length) break
    // Bir önceki pencerenin son konuşması yeni pencerenin başına alınır (örtüşme); en az bir adım ilerlenir.
    index = Math.max(index + 1, last - 1)
  }
  return chunks
}
