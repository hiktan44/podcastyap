'use client'

import Image from 'next/image'
import Link from 'next/link'
import { Check, LoaderCircle, Video } from 'lucide-react'
import { useEffect, useState, type FormEvent } from 'react'
import { usePodcastContext } from '@/context/PodcastContext'
import { maxVideoScriptLength, videoAvatars, type VideoJob, type VideoSpeaker } from '@/lib/video-avatars'
import { loginHref, useSession } from '@/services/auth-client'

interface VideoRequest {
  requestId: string
  title: string
  script: string
  maleAvatar: string
  femaleAvatar: string
}

function AvatarPicker({ speaker, value, onChange }: {
  speaker: VideoSpeaker
  value: string
  onChange: (value: string) => void
}) {
  return (
    <fieldset className="min-w-0 space-y-3">
      <legend className="text-lg font-semibold">{speaker === 'female' ? 'Kadın sunucu' : 'Erkek sunucu'}</legend>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 sm:gap-3 lg:grid-cols-2 xl:grid-cols-4">
        {videoAvatars.filter((avatar) => avatar.speaker === speaker).map((avatar) => (
          <label key={avatar.id} className="relative cursor-pointer">
            <input
              type="radio"
              className="peer sr-only"
              name={speaker}
              value={avatar.id}
              checked={value === avatar.id}
              onChange={() => onChange(avatar.id)}
            />
            <span className="block overflow-hidden rounded-lg border border-border bg-secondary peer-checked:border-primary peer-focus-visible:ring-2 peer-focus-visible:ring-primary">
              <Image
                src={`/video-avatars/${avatar.id}.webp`}
                alt=""
                width={480}
                height={270}
                sizes="(max-width: 640px) 30vw, 155px"
                className="aspect-video w-full object-cover"
              />
              <span className="block px-2 py-2">
                <span className="block text-sm font-semibold">{avatar.name}</span>
                <span className="block text-xs text-gray-300">{avatar.look}</span>
              </span>
            </span>
            {value === avatar.id && (
              <Check size={18} aria-hidden="true" className="absolute right-1.5 top-1.5 rounded-full bg-primary p-0.5 text-black" />
            )}
          </label>
        ))}
      </div>
    </fieldset>
  )
}

async function readProject(id?: string) {
  const response = await fetch(`/api/video-podcast${id ? '?id=' + encodeURIComponent(id) : ''}`, { cache: 'no-store' })
  const data = await response.json()
  if (!response.ok) throw new Error(data.error || 'Video durumu okunamadı.')
  return data as { available: boolean; job: VideoJob | null }
}

export default function VideoPodcastStudio() {
  const { state } = usePodcastContext()
  const session = useSession()
  const [title, setTitle] = useState('')
  const [script, setScript] = useState(state.podcastText ?? '')
  const [femaleAvatar, setFemaleAvatar] = useState('tess')
  const [maleAvatar, setMaleAvatar] = useState('sawyer')
  const [available, setAvailable] = useState<boolean | null>(null)
  const [job, setJob] = useState<VideoJob | null>(null)
  const [pending, setPending] = useState<VideoRequest | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const storageKey = session.user ? `video-podcast:${session.user.id}` : null

  useEffect(() => {
    if (session.loading) return
    let active = true
    const load = async () => {
      try {
        const data = await readProject()
        if (!active) return
        setAvailable(data.available)
        setJob(data.job)
        if (storageKey) {
          const stored = sessionStorage.getItem(storageKey)
          if (stored) {
            const draft = JSON.parse(stored) as VideoRequest
            if (data.job?.id === draft.requestId && data.job.status !== 'submitting') {
              sessionStorage.removeItem(storageKey)
            } else {
              setPending(draft)
              setTitle(draft.title)
              setScript(draft.script)
              setFemaleAvatar(draft.femaleAvatar)
              setMaleAvatar(draft.maleAvatar)
            }
          }
        }
      } catch {
        if (active) setError('Stüdyo durumu yüklenemedi. Sayfayı yenileyip tekrar deneyin.')
      }
    }
    void load()
    return () => { active = false }
  }, [session.loading, storageKey])

  const videoId = job?.id
  const videoStatus = job?.status
  const needsRefresh = videoStatus === 'processing' || (videoStatus === 'completed' && !job?.videoUrl)
  useEffect(() => {
    if (!videoId || !needsRefresh) return
    let active = true
    let timer: number | undefined
    const refresh = async () => {
      try {
        const data = await readProject(videoId)
        if (!active) return
        setJob(data.job)
        setError('')
        if (data.job?.status !== 'processing' && !(data.job?.status === 'completed' && !data.job.videoUrl)) return
      } catch {
        if (!active) return
        setError('Durum geçici olarak okunamadı. Tekrar kontrol ediliyor.')
      }
      timer = window.setTimeout(refresh, 10000)
    }
    timer = window.setTimeout(refresh, 6000)
    return () => {
      active = false
      window.clearTimeout(timer)
    }
  }, [videoId, needsRefresh])

  async function renderVideo(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy || !storageKey || !available || videoStatus === 'processing') return
    const request = pending ?? { requestId: crypto.randomUUID(), title, script, femaleAvatar, maleAvatar }
    setBusy(true)
    setError('')
    setPending(request)
    try {
      sessionStorage.setItem(storageKey, JSON.stringify(request))
      const response = await fetch('/api/video-podcast', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(request),
      })
      const data = await response.json()
      if (!response.ok) {
        if ([400, 401, 403, 409, 413, 422].includes(response.status)) {
          sessionStorage.removeItem(storageKey)
          setPending(null)
        }
        throw new Error(data.error || 'Video isteği gönderilemedi.')
      }
      setJob(data.job)
      sessionStorage.removeItem(storageKey)
      setPending(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Video isteği gönderilemedi.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="space-y-6">
      <form onSubmit={renderVideo} className="space-y-5 rounded-xl border border-border bg-secondary/50 p-4 sm:p-6">
        <fieldset disabled={busy || Boolean(pending) || videoStatus === 'processing'} className="grid min-w-0 gap-6 lg:grid-cols-2">
          <AvatarPicker speaker="female" value={femaleAvatar} onChange={setFemaleAvatar} />
          <AvatarPicker speaker="male" value={maleAvatar} onChange={setMaleAvatar} />
          <label className="block lg:col-span-2">
            <span className="mb-2 block font-semibold">Bölüm başlığı</span>
            <input
              required maxLength={100} value={title} onChange={(event) => setTitle(event.target.value)}
              placeholder="Örn. Yeni nesil podcast stüdyoları"
              className="w-full rounded-lg border border-border bg-dark px-3 py-2 focus:border-primary focus:outline-none"
            />
          </label>
          <label className="block lg:col-span-2">
            <span className="mb-2 block font-semibold">Senaryo</span>
            <textarea
              required rows={8} maxLength={maxVideoScriptLength} value={script}
              onChange={(event) => setScript(event.target.value)}
              placeholder={'Erkek: Bu bölümde yeni nesil podcast stüdyolarını konuşuyoruz.\nKadın: Önce iki kişilik bir sohbette sesin rolüyle başlayalım.'}
              aria-describedby="senaryo-yardim" className="w-full rounded-lg border border-border bg-dark p-3 focus:border-primary focus:outline-none"
            />
            <span id="senaryo-yardim" className="mt-1 block text-sm text-gray-300">
              Her konuşma sırasını Erkek: veya Kadın: ile başlat. En fazla 50 konuşma sırası.
              Video için senaryo Türkçe olarak yeniden seslendirilir.
            </span>
          </label>
        </fieldset>
        {!script && <Link href="/create-podcast" className="inline-block text-sm font-medium text-primary hover:underline">Bir yazı, web sayfası veya PDF’den senaryo hazırla</Link>}
        <p className="text-sm text-gray-300">Yatay 16:9 · 1080p · Üretim için senaryo HeyGen’e gönderilir.</p>
        {error && <p role="alert" className="text-sm text-red-300">{error}</p>}
        <div className="flex flex-wrap items-center gap-3">
          {available === false ? (
            <p role="status" className="text-sm text-gray-300">Video üretimi şu anda kullanıma kapalı. Aşağıdan örneği izleyebilirsin.</p>
          ) : !session.loading && !session.user ? (
            <Link href={loginHref('/video-podcast')} className="primary-btn">Video hazırlamak için giriş yap</Link>
          ) : (
            <button type="submit" disabled={busy || !available || videoStatus === 'processing'} className="primary-btn gap-2 disabled:opacity-50">
              {busy ? <LoaderCircle size={16} className="animate-spin" aria-hidden="true" /> : <Video size={16} aria-hidden="true" />}
              {busy ? 'HeyGen’e gönderiliyor…' : pending ? 'Aynı isteği tekrar kontrol et' : 'Video oluştur'}
            </button>
          )}
        </div>
      </form>

      {job && (
        <section aria-labelledby="video-sonuc" className="space-y-3 rounded-xl border border-border bg-secondary p-5">
          <h2 id="video-sonuc" className="text-xl font-semibold">{job.title}</h2>
          {job.status === 'processing' && <p role="status">Video hazırlanıyor. Bu sayfayı kapatıp daha sonra dönebilirsin.</p>}
          {job.status === 'submitting' && <p role="status">Gönderim henüz doğrulanmadı. Aynı isteği tekrar kontrol edebilirsin.</p>}
          {job.status === 'failed' && <p role="status">Video oluşturulamadı. Senaryonu kontrol edip yeni bir video başlatabilirsin.</p>}
          {job.status === 'completed' && job.videoUrl && (
            <>
              <video src={job.videoUrl} controls playsInline preload="metadata" className="aspect-video w-full rounded-lg bg-black" />
              <a href={job.videoUrl} download className="primary-btn" target="_blank" rel="noopener noreferrer">MP4’ü aç</a>
            </>
          )}
        </section>
      )}
    </div>
  )
}
