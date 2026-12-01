'use client'

import Link from 'next/link'
import { LoaderCircle, Video } from 'lucide-react'
import { useEffect, useState, type FormEvent } from 'react'
import { usePodcastContext } from '@/context/PodcastContext'
import { maxVideoScriptLength, videoAvatars, type VideoJob } from '@/lib/video-avatars'
import { loginHref, useSession } from '@/services/auth-client'
import { splitPodcastRecording, type VideoAudioScene } from '@/lib/podcast-video-audio'
import type { PodcastAudioRun } from '@/lib/wav'
import VideoAvatarCatalog, { type AvatarSelection } from './VideoAvatarCatalog'
import PodcastRecordingImport, { type ImportedPodcastRecording } from './PodcastRecordingImport'

interface VideoRequest {
  requestId: string
  title: string
  script: string
  audioScenes?: VideoAudioScene[]
  maleAvatar: string
  femaleAvatar: string
  femaleGroup?: string
  maleGroup?: string
  femaleLook?: string
  maleLook?: string
}

function initialAvatar(value: string, groupId?: string, lookId?: string): AvatarSelection {
  const local = videoAvatars.find((avatar) => avatar.id === value)
  return { value, groupId: groupId ?? local?.groupId ?? '', lookId: lookId ?? local?.heygenId }
}

async function readProject(id?: string) {
  const response = await fetch(`/api/video-podcast${id ? '?id=' + encodeURIComponent(id) : ''}`, { cache: 'no-store' })
  const data = await response.json()
  if (!response.ok) throw new Error(data.error || 'Video durumu okunamadı.')
  return data as { available: boolean; job: VideoJob | null }
}

async function uploadAudioScene(wav: Uint8Array, onWait: (seconds: number) => void): Promise<string> {
  for (let attempt = 0; ; attempt++) {
    const response = await fetch('/api/video-podcast/audio', {
      method: 'POST',
      headers: { 'Content-Type': 'audio/wav' },
      body: wav as BodyInit,
    })
    const data = await response.json().catch(() => ({}))
    if (response.ok && typeof data.token === 'string') return data.token

    const seconds = Number(response.headers.get('Retry-After') ?? 60)
    if (response.status !== 429 || attempt >= 3 || !Number.isFinite(seconds) || seconds > 120) {
      throw new Error(data.error || 'Podcast sesi yüklenemedi.')
    }
    const wait = Math.max(seconds, 5 * (attempt + 1))
    onWait(wait)
    await new Promise<void>((resolve) => window.setTimeout(resolve, wait * 1000))
  }
}

async function prepareAudioScenes(url: string, runs: PodcastAudioRun[], onProgress: (value: string) => void) {
  const recording = await fetch(url)
  if (!recording.ok) throw new Error('Podcast kaydı açılamadı. Sonuç ekranından yeniden deneyin.')
  const parts = splitPodcastRecording(new Uint8Array(await recording.arrayBuffer()), runs)
  const scenes: VideoAudioScene[] = []
  for (const { speaker, wav } of parts) {
    const progress = `${scenes.length}/${parts.length}`
    onProgress(`Podcast sesi yükleniyor (${progress})…`)
    const token = await uploadAudioScene(wav, (seconds) => {
      onProgress(`HeyGen ses yükleme sınırı (${progress}) · ${seconds} sn bekleniyor…`)
    })
    scenes.push({ speaker, token })
  }
  return scenes
}

export default function VideoPodcastStudio() {
  const { state } = usePodcastContext()
  const session = useSession()
  const fromResult = Boolean(state.podcastAudioUrl && state.podcastText && state.podcastAudioText === state.podcastText)
  const [imported, setImported] = useState<ImportedPodcastRecording | null>(null)
  const currentRecording = fromResult && state.podcastAudioUrl && state.podcastAudioRuns?.length
    ? { url: state.podcastAudioUrl, runs: state.podcastAudioRuns }
    : null
  const recording = imported ?? currentRecording
  const [title, setTitle] = useState(() => fromResult ? 'Podcast bölümü' : '')
  const [script, setScript] = useState(state.podcastText ?? '')
  const [female, setFemale] = useState<AvatarSelection>(() => initialAvatar('tess'))
  const [male, setMale] = useState<AvatarSelection>(() => initialAvatar('sawyer'))
  const [available, setAvailable] = useState<boolean | null>(null)
  const [job, setJob] = useState<VideoJob | null>(null)
  const [pending, setPending] = useState<VideoRequest | null>(null)
  const [busy, setBusy] = useState(false)
  const [submitMessage, setSubmitMessage] = useState('')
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
              setFemale(initialAvatar(draft.femaleAvatar, draft.femaleGroup, draft.femaleLook))
              setMale(initialAvatar(draft.maleAvatar, draft.maleGroup, draft.maleLook))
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
    if (busy || !storageKey || !available || !female.value || !male.value || videoStatus === 'processing') return
    setBusy(true)
    setError('')
    setSubmitMessage(recording && !pending ? 'Podcast sesi hazırlanıyor…' : 'Video HeyGen’e gönderiliyor…')
    try {
      let request = pending
      if (!request) {
        const audioScenes = recording ? await prepareAudioScenes(recording.url, recording.runs, setSubmitMessage) : undefined
        request = {
          requestId: crypto.randomUUID(), title, script: audioScenes ? '' : script, audioScenes,
          femaleAvatar: female.value, maleAvatar: male.value,
          femaleGroup: female.groupId, maleGroup: male.groupId,
          femaleLook: female.lookId, maleLook: male.lookId,
        }
        setPending(request)
        sessionStorage.setItem(storageKey, JSON.stringify(request))
      }
      setSubmitMessage('Video HeyGen’e gönderiliyor…')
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
      setSubmitMessage('')
      setBusy(false)
    }
  }

  return (
    <div className="space-y-6">
      <form onSubmit={renderVideo} className="space-y-5 rounded-xl border border-border bg-secondary/50 p-4 sm:p-6">
        <fieldset disabled={busy || Boolean(pending) || videoStatus === 'processing'} className="grid min-w-0 gap-6 lg:grid-cols-2">
          <VideoAvatarCatalog female={female} male={male} selectFemale={setFemale} selectMale={setMale} />
          {!currentRecording && (
            <PodcastRecordingImport onImport={(file) => {
              setImported(file)
              if (file) setTitle((current) => current || file.name)
              setError('')
            }} />
          )}
          <label className="block lg:col-span-2">
            <span className="mb-2 block font-semibold">Bölüm başlığı</span>
            <input
              required maxLength={100} value={title} onChange={(event) => setTitle(event.target.value)}
              placeholder="Örn. Yeni nesil podcast stüdyoları"
              className="w-full rounded-lg border border-border bg-dark px-3 py-2 focus:border-primary focus:outline-none"
            />
          </label>
          {recording || pending?.audioScenes ? (
            <div className="rounded-md border border-border bg-dark p-3 text-sm text-gray-300 lg:col-span-2">
              <p className="mb-1 font-semibold text-foreground">Podcast kaydı videoda kullanılacak</p>
              {recording && <audio src={recording.url} controls className="w-full" />}
            </div>
          ) : (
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
          )}
        </fieldset>
        {!script && !recording && !pending?.audioScenes && <Link href="/create-podcast" className="inline-block text-sm font-medium text-primary hover:underline">Bir yazı, web sayfası veya PDF’den senaryo hazırla</Link>}
        <p className="text-sm text-gray-300">
          Yatay 16:9 · 1080p · Üretim için {recording || pending?.audioScenes ? 'podcast ses kaydı' : 'senaryo'} HeyGen’e gönderilir.
        </p>
        {error && <p role="alert" className="text-sm text-red-300">{error}</p>}
        <div className="flex flex-wrap items-center gap-3">
          {available === false ? (
            <p role="status" className="text-sm text-gray-300">Video üretimi şu anda kullanıma kapalı. Aşağıdan örneği izleyebilirsin.</p>
          ) : !session.loading && !session.user ? (
            <Link href={loginHref('/video-podcast')} className="primary-btn">Video hazırlamak için giriş yap</Link>
          ) : (
            <button type="submit" disabled={busy || !available || !female.value || !male.value || videoStatus === 'processing'} className="primary-btn gap-2 disabled:opacity-50">
              {busy ? <LoaderCircle size={16} className="animate-spin" aria-hidden="true" /> : <Video size={16} aria-hidden="true" />}
              {busy ? submitMessage : pending ? 'Aynı isteği tekrar kontrol et' : 'Video oluştur'}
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
