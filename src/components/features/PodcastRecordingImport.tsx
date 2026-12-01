'use client'

import { useEffect, useState } from 'react'
import { MAX_VIDEO_AUDIO_SECONDS, splitPodcastRecording } from '@/lib/podcast-video-audio'
import { parseWav, type PodcastAudioRun } from '@/lib/wav'

export interface ImportedPodcastRecording {
  url: string
  runs: PodcastAudioRun[]
  name: string
}

export default function PodcastRecordingImport({ onImport }: {
  onImport: (recording: ImportedPodcastRecording | null) => void
}) {
  const [wav, setWav] = useState<File | null>(null)
  const [timing, setTiming] = useState<File | null>(null)
  const [error, setError] = useState('')
  const [reading, setReading] = useState(false)
  const [importedUrl, setImportedUrl] = useState<string | null>(null)
  useEffect(() => () => {
    if (importedUrl) URL.revokeObjectURL(importedUrl)
  }, [importedUrl])

  async function readFiles() {
    if (!wav || !timing || reading) return
    setError('')
    if (wav.size > 130 * 1024 * 1024 || timing.size > 64 * 1024) {
      setError('WAV dosyası veya konuşmacı zamanlaması çok büyük.')
      return
    }
    setReading(true)
    try {
      const runs: unknown = JSON.parse(await timing.text())
      if (!Array.isArray(runs) || runs.length === 0 || runs.length > 500 ||
          !runs.every((r): r is PodcastAudioRun =>
            r && (r.speaker === 'male' || r.speaker === 'female') && Number.isSafeInteger(r.bytes) && r.bytes > 0)) {
        throw new Error('Konuşmacı zamanlaması geçersiz.')
      }
      const bytes = new Uint8Array(await wav.arrayBuffer())
      const { format, data } = parseWav(bytes)
      if (format.channels !== 1 || format.bitsPerSample !== 16 || format.sampleRate < 8000 || format.sampleRate > 48000) {
        throw new Error('Tek kanallı, 16 bit PCM WAV seç.')
      }
      if (data.length / (2 * format.sampleRate) > MAX_VIDEO_AUDIO_SECONDS) throw new Error('Kayıt en fazla 45 dakika olabilir.')
      splitPodcastRecording(bytes, runs)
      const url = URL.createObjectURL(wav)
      setImportedUrl(url)
      onImport({ url, runs, name: wav.name.replace(/\.wav$/i, '').slice(0, 100) })
    } catch (err) {
      setError(err instanceof SyntaxError ? 'Konuşmacı zamanlaması geçerli bir JSON dosyası olmalı.'
        : err instanceof Error ? err.message : 'Kayıt açılamadı.')
    } finally {
      setReading(false)
    }
  }

  function clear() {
    setImportedUrl(null)
    setWav(null)
    setTiming(null)
    setError('')
    onImport(null)
  }

  return (
    <details className="rounded-md border border-border bg-dark/60 p-3 text-sm lg:col-span-2">
      <summary className="cursor-pointer font-semibold text-foreground">Hazır ses kaydını içe aktar</summary>
      {importedUrl ? (
        <button type="button" onClick={clear} className="mt-3 text-primary underline">İçe aktarılan kaydı kaldır</button>
      ) : (
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <label className="min-w-0 space-y-1">
            <span className="block">WAV ses kaydı</span>
            <input type="file" accept=".wav,audio/wav" onChange={(e) => setWav(e.target.files?.[0] ?? null)}
              disabled={reading} className="block w-full text-xs text-gray-300" />
          </label>
          <label className="min-w-0 space-y-1">
            <span className="block">Konuşmacı zamanlaması (JSON)</span>
            <input type="file" accept=".json,application/json" onChange={(e) => setTiming(e.target.files?.[0] ?? null)}
              disabled={reading} className="block w-full text-xs text-gray-300" />
          </label>
          <p className="text-xs text-gray-300 sm:col-span-2">
            Zamanlama dosyasında her konuşma parçası, sırayla konuşmacı (<code>speaker</code>) ve PCM bayt uzunluğu (<code>bytes</code>) ile belirtilir.
          </p>
          {error && <p role="alert" className="text-red-300 sm:col-span-2">{error}</p>}
          <button type="button" className="primary-btn justify-self-start disabled:opacity-50" disabled={!wav || !timing || reading} onClick={readFiles}>
            {reading ? 'Kayıt kontrol ediliyor…' : 'Kaydı kullan'}
          </button>
        </div>
      )}
    </details>
  )
}
