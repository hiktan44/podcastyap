import { parseWav, pcmToWav, type PodcastAudioRun } from '@/lib/wav'

export const VIDEO_SCENE_LIMIT = 50
export const MAX_AUDIO_SCENE_BYTES = 20 * 1024 * 1024
export const MAX_VIDEO_AUDIO_SECONDS = 45 * 60

export interface VideoAudioScene {
  speaker: PodcastAudioRun['speaker']
  token: string
}

/** Kesim noktaları PCM baytlarına göre belirlenir. Ses yeniden örneklenmez. */
export function splitPodcastRecording(wav: Uint8Array, runs: PodcastAudioRun[]) {
  const { format, data } = parseWav(wav)
  const blockSize = format.channels * format.bitsPerSample / 8
  const segments: Array<{ speaker: PodcastAudioRun['speaker']; start: number; end: number }> = []
  let offset = 0
  for (const run of runs) {
    if (!Number.isSafeInteger(run.bytes) || run.bytes <= 0 || run.bytes % blockSize !== 0 ||
        run.bytes + offset > data.length || (run.speaker !== 'male' && run.speaker !== 'female')) {
      throw new Error('Konuşma sıraları ses kaydıyla eşleşmiyor.')
    }
    const previous = segments.at(-1)
    if (previous?.speaker === run.speaker) {
      previous.end += run.bytes
    } else {
      segments.push({ speaker: run.speaker, start: offset, end: offset + run.bytes })
    }
    offset += run.bytes
  }
  if (offset !== data.length || segments.length < 2) throw new Error('Ses kaydında iki ayrı konuşmacı bulunamadı.')
  if (segments.length > VIDEO_SCENE_LIMIT) throw new Error('Bir video en fazla 50 konuşma sahnesi içerebilir.')
  if (data.length / (blockSize * format.sampleRate) > MAX_VIDEO_AUDIO_SECONDS) {
    throw new Error('Video için ses kaydı en fazla 45 dakika olabilir.')
  }
  return segments.map(({ start, end, speaker }) => {
    if (end - start + 44 > MAX_AUDIO_SCENE_BYTES) throw new Error('Bir konuşma sahnesinin ses dosyası çok büyük.')
    return { speaker, wav: pcmToWav(data.subarray(start, end), format) }
  })
}
