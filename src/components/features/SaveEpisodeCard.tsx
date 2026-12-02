'use client'

import { useState } from 'react'
import Link from 'next/link'
import { Bookmark, CheckCircle, Loader } from 'lucide-react'
import type { PodcastAudioRun } from '@/lib/wav'
import { saveEpisode, suggestTitle, useArchiveStatus } from '@/services/episodes-client'

interface Props {
  script: string
  audioUrl: string
  runs?: PodcastAudioRun[]
}

/** Sonuç ekranında "Bölümlerime kaydet". Özellik kapalıysa hiçbir şey göstermez. */
export default function SaveEpisodeCard({ script, audioUrl, runs }: Props) {
  const status = useArchiveStatus()
  const [title, setTitle] = useState(() => suggestTitle(script))
  const [progress, setProgress] = useState<number | null>(null)
  const [savedId, setSavedId] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  if (status.loading || !status.archive) return null

  if (!status.signedIn) {
    return (
      <div className="flex flex-col items-start justify-between gap-4 rounded-lg border border-border bg-dark p-4 sm:flex-row sm:items-center">
        <div>
          <h3 className="font-semibold">Bu bölümü arşivine ekle</h3>
          <p className="text-sm text-gray-300">Giriş yaparsan bölümlerinde konuşulan her konuyu sonradan arayıp o saniyeden dinleyebilirsin.</p>
        </div>
        <Link href="/giris?next=/create-podcast/result" className="shrink-0 rounded-md border border-border px-4 py-2 font-medium hover:border-primary">
          Giriş yap
        </Link>
      </div>
    )
  }

  if (savedId) {
    return (
      <div className="flex flex-col items-start justify-between gap-4 rounded-lg border border-primary/40 bg-dark p-4 sm:flex-row sm:items-center" role="status">
        <div className="flex items-center gap-3">
          <CheckCircle size={20} className="text-primary" aria-hidden="true" />
          <div>
            <h3 className="font-semibold">Bölümlerine kaydedildi</h3>
            <p className="text-sm text-gray-300">Birkaç saniye içinde bölüm içinde arama yapılabilir olacak.</p>
          </div>
        </div>
        <Link href={`/bolumlerim/${savedId}`} className="primary-btn shrink-0">Bölümü aç</Link>
      </div>
    )
  }

  const busy = progress !== null
  const handleSave = async () => {
    if (!title.trim() || busy) return
    setError(null)
    setProgress(0)
    try {
      setSavedId(await saveEpisode({ title: title.trim(), script, audioUrl, runs }, setProgress))
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Bölüm kaydedilemedi.')
    } finally {
      setProgress(null)
    }
  }

  return (
    <div className="rounded-lg border border-border bg-dark p-4">
      <div className="mb-3 flex items-start gap-3">
        <Bookmark size={20} className="mt-0.5 shrink-0 text-primary" aria-hidden="true" />
        <div>
          <h3 className="font-semibold">Bölümlerime kaydet</h3>
          <p className="text-sm text-gray-300">Kaydettiğin bölümlerde “hangi bölümde ne konuşuldu?” diye arayabilir, sonucu tam o saniyeden dinleyebilirsin.</p>
        </div>
      </div>
      <div className="flex flex-col gap-3 sm:flex-row">
        <label className="sr-only" htmlFor="bolum-adi">Bölüm adı</label>
        <input
          id="bolum-adi"
          value={title}
          maxLength={160}
          onChange={(e) => setTitle(e.target.value)}
          disabled={busy}
          placeholder="Bölüm adı"
          className="min-w-0 flex-1 rounded-md border border-gray-700 bg-gray-800/50 px-3 py-2 text-gray-100 focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
        />
        <button type="button" onClick={handleSave} disabled={busy || !title.trim()} className="primary-btn shrink-0 gap-2 disabled:opacity-60">
          {busy ? <Loader size={16} className="animate-spin" aria-hidden="true" /> : <Bookmark size={16} aria-hidden="true" />}
          {busy ? `Kaydediliyor %${progress}` : 'Kaydet'}
        </button>
      </div>
      {error && <p role="alert" className="mt-2 text-sm text-red-300">{error}</p>}
    </div>
  )
}
