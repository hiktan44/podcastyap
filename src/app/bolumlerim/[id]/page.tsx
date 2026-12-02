'use client'

import { Suspense, useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { useParams, useSearchParams } from 'next/navigation'
import { ArrowLeft, Clock, Info, Play, Sparkles } from 'lucide-react'
import { CenterLoader, Notice } from '@/components/features/EpisodeUi'
import { formatTimestamp } from '@/lib/episode-timeline'
import {
  episodeAudioUrl, getEpisode, similarEpisodes, useArchiveStatus, type EpisodeDetail,
} from '@/services/episodes-client'

type Similar = Awaited<ReturnType<typeof similarEpisodes>>

function Episode() {
  const status = useArchiveStatus()
  const { id } = useParams<{ id: string }>()
  const params = useSearchParams()
  const startAt = Number(params.get('t'))
  const audioRef = useRef<HTMLAudioElement>(null)
  const [episode, setEpisode] = useState<EpisodeDetail | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [active, setActive] = useState(-1)
  const [similar, setSimilar] = useState<Similar | null>(null)

  const ready = !status.loading && status.archive && status.signedIn

  useEffect(() => {
    if (!ready || !id) return
    setEpisode(null)
    setError(null)
    getEpisode(id).then(setEpisode).catch((e) => setError(e instanceof Error ? e.message : 'Bölüm okunamadı.'))
  }, [ready, id])

  useEffect(() => {
    if (!ready || !status.semantic || !id) return
    setSimilar(null)
    similarEpisodes(id).then(setSimilar).catch(() => setSimilar([]))
  }, [ready, status.semantic, id])

  const segmentAt = (seconds: number) => {
    if (!episode) return -1
    for (let i = episode.segments.length - 1; i >= 0; i--) if (episode.segments[i].start <= seconds + 0.05) return i
    return 0
  }

  const scrollTo = (index: number) => {
    document.getElementById(`an-${index}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }

  const seek = (seconds: number, play = true) => {
    const audio = audioRef.current
    const index = segmentAt(seconds)
    setActive(index)
    scrollTo(index)
    if (!audio) return
    audio.currentTime = seconds
    if (play) audio.play().catch(() => undefined)
  }

  // Bağlantıdaki ?t= saniyesinden başlat.
  useEffect(() => {
    if (!episode || !Number.isFinite(startAt) || startAt <= 0) return
    const index = segmentAt(startAt)
    setActive(index)
    const timer = setTimeout(() => scrollTo(index), 100)
    const audio = audioRef.current
    if (!audio) return () => clearTimeout(timer)
    const apply = () => {
      audio.currentTime = startAt
      audio.play().catch(() => undefined)
    }
    if (audio.readyState >= 1) apply()
    else audio.addEventListener('loadedmetadata', apply, { once: true })
    return () => {
      clearTimeout(timer)
      audio.removeEventListener('loadedmetadata', apply)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [episode, startAt])

  if (status.loading) return <CenterLoader />
  if (!status.archive) return <Notice title="Bölüm arşivi henüz etkin değil" text="Bu özellik açıldığında bölümlerin burada görünecek." />
  if (!status.signedIn) {
    return (
      <Notice title="Bu bölümü görmek için giriş yap" text="Bölümler hesabına bağlıdır; yalnız sen görebilirsin.">
        <Link href={`/giris?next=${encodeURIComponent(`/bolumlerim/${id}${startAt > 0 ? `?t=${startAt}` : ''}`)}`} className="primary-btn">Giriş yap</Link>
      </Notice>
    )
  }
  if (error) {
    return (
      <Notice title="Bölüm açılamadı" text={error}>
        <Link href="/bolumlerim" className="primary-btn">Bölümlerime dön</Link>
      </Notice>
    )
  }
  if (!episode) return <CenterLoader />

  return (
    <div className="mx-auto max-w-4xl space-y-8">
      <div>
        <Link href="/bolumlerim" className="mb-4 inline-flex items-center gap-2 text-sm text-gray-400 hover:text-primary">
          <ArrowLeft size={16} aria-hidden="true" />
          Bölümlerim
        </Link>
        <h1 className="text-3xl font-bold">{episode.title}</h1>
        <div className="mt-2 flex flex-wrap items-center gap-2 text-sm text-gray-400">
          <span>{new Date(episode.createdAt).toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric' })}</span>
          {episode.durationSeconds > 0 && (<><span aria-hidden="true">•</span><Clock size={14} aria-hidden="true" /><span>{formatTimestamp(episode.durationSeconds)}</span></>)}
        </div>
      </div>

      <div className="sticky top-2 z-10 rounded-lg bg-secondary p-4 shadow-lg">
        {episode.audioReady ? (
          <audio
            ref={audioRef}
            src={episodeAudioUrl(episode.id)}
            controls
            preload="metadata"
            className="w-full"
            onTimeUpdate={(e) => {
              const index = segmentAt(e.currentTarget.currentTime)
              if (index !== active) setActive(index)
            }}
          />
        ) : (
          <p className="text-sm text-gray-300">Bu bölümün ses kaydı yok ya da yüklemesi tamamlanmadı. Metin aşağıda.</p>
        )}
        {episode.timing === 'estimated' && (
          <p className="mt-2 flex items-center gap-2 text-xs text-gray-400">
            <Info size={14} aria-hidden="true" />
            Zaman damgaları konuşma uzunluğuna göre hesaplandı; birkaç saniye sapabilir.
          </p>
        )}
      </div>

      <section aria-labelledby="bolum-metni" className="rounded-lg bg-secondary p-6">
        <h2 id="bolum-metni" className="mb-4 text-lg font-medium">Bölüm metni</h2>
        <ol className="space-y-1">
          {episode.segments.map((segment, index) => (
            <li key={index} id={`an-${index}`}
              className={`flex gap-3 rounded-md p-2 transition-colors ${index === active ? 'bg-primary/10 ring-1 ring-primary/40' : 'hover:bg-gray-800/60'}`}>
              <button type="button" onClick={() => seek(segment.start)} disabled={!episode.audioReady}
                aria-label={`${formatTimestamp(segment.start)} anından dinle`}
                className="inline-flex h-fit shrink-0 items-center gap-1 rounded-md bg-gray-800 px-2 py-0.5 font-mono text-xs text-primary hover:bg-gray-700 disabled:text-gray-400">
                <Play size={11} aria-hidden="true" />
                {formatTimestamp(segment.start)}
              </button>
              <p className="text-sm leading-relaxed text-gray-200">
                <span className="mr-1 font-semibold text-gray-400">{segment.speaker === 'male' ? 'Erkek:' : 'Kadın:'}</span>
                {segment.text}
              </p>
            </li>
          ))}
        </ol>
      </section>

      {status.semantic && (
        <section aria-labelledby="benzer-bolumler">
          <h2 id="benzer-bolumler" className="mb-4 flex items-center gap-2 text-lg font-medium">
            <Sparkles size={18} className="text-primary" aria-hidden="true" />
            Benzer bölümler
          </h2>
          {!similar && <p className="text-sm text-gray-400" role="status">Benzer bölümler aranıyor...</p>}
          {similar && similar.length === 0 && (
            <p className="rounded-lg bg-secondary p-4 text-sm text-gray-300">
              Konusu bu bölüme yakın başka bölüm bulunamadı. Daha fazla bölüm kaydettikçe burada görünecek.
            </p>
          )}
          {similar && similar.length > 0 && (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {similar.map((item) => (
                <Link key={item.id} href={`/bolumlerim/${item.id}`} className="rounded-lg bg-secondary p-4 transition-colors hover:bg-gray-800">
                  <h3 className="font-semibold">{item.title}</h3>
                  {item.durationSeconds > 0 && (
                    <p className="mt-1 flex items-center gap-1 text-xs text-gray-400">
                      <Clock size={12} aria-hidden="true" />
                      {formatTimestamp(item.durationSeconds)}
                    </p>
                  )}
                </Link>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  )
}

export default function BolumPage() {
  return (
    <Suspense fallback={<CenterLoader />}>
      <Episode />
    </Suspense>
  )
}
