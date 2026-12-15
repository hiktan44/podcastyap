'use client'

// Podcastler: kullanıcının kayıtlı bölümleri ve tek ekranda hızlı podcast üretimi.
// Önceden bu sayfa örnek (sahte) bir liste gösteriyor, "Podcast Oluştur" düğmesi de gerçek seslendirme
// yerine hazır bir demo ses dosyasını çalıyordu. Artık senaryo ve ses, sihirbazla aynı sunucu uçlarından
// (/api/web-content, /api/podcast/dialog, /api/tts/speech) gerçekten üretilir.

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { Download, FileText, Globe, Loader, Mic, Plus, Upload } from 'lucide-react'
import { FileUpload } from '@/components/FileUpload'
import GeminiVoicePicker from '@/components/features/GeminiVoicePicker'
import SaveEpisodeCard from '@/components/features/SaveEpisodeCard'
import { usePodcastContext } from '@/context/PodcastContext'
import type { PodcastAudioRun } from '@/lib/wav'
import { normalizeWebUrl, WEB_URL_ERROR } from '@/lib/web-url'
import { generatePodcastFromFiles, generatePodcastFromText, generatePodcastFromUrl } from '@/services/api'
import { loginHref, useSession } from '@/services/auth-client'
import { listEpisodes, useArchiveStatus, type EpisodeSummary } from '@/services/episodes-client'
import { generateGeminiPodcastRecording, isGeminiTtsEnabled } from '@/services/gemini-tts'

type Tab = 'files' | 'url' | 'text'

const DURATIONS = [5, 10, 15, 20, 30]

function formatDuration(seconds: number): string {
  const total = Math.max(0, Math.round(seconds))
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`
}

export default function PodcastsPage() {
  const session = useSession()
  const archive = useArchiveStatus()
  const { state, setPodcastText, setPodcastAudioUrl } = usePodcastContext()
  const createRef = useRef<HTMLDivElement>(null)

  const [episodes, setEpisodes] = useState<EpisodeSummary[] | null>(null)
  const [tab, setTab] = useState<Tab>('url')
  const [duration, setDuration] = useState(5)
  const [webUrl, setWebUrl] = useState('')
  const [urlError, setUrlError] = useState<string | null>(null)
  const [files, setFiles] = useState<FileList | null>(null)
  const [sourceText, setSourceText] = useState('')
  const [script, setScript] = useState('')
  const [busy, setBusy] = useState<'script' | 'audio' | null>(null)
  const [status, setStatus] = useState('')
  const [note, setNote] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loginNeeded, setLoginNeeded] = useState(false)
  const [audio, setAudio] = useState<{ url: string; runs: PodcastAudioRun[]; script: string } | null>(null)

  const needsLogin = !session.loading && session.authRequired && !session.user

  useEffect(() => {
    if (archive.loading || !archive.archive || !archive.signedIn) return
    let alive = true
    listEpisodes().then((list) => alive && setEpisodes(list)).catch(() => alive && setEpisodes([]))
    return () => { alive = false }
  }, [archive.loading, archive.archive, archive.signedIn])

  const fail = (caught: unknown, fallback: string) => {
    console.error(caught)
    setLoginNeeded((caught as { loginRequired?: boolean } | null)?.loginRequired === true)
    setError(caught instanceof Error && caught.message ? caught.message : fallback)
  }

  const canWriteScript = !busy && (
    (tab === 'url' && webUrl.trim() !== '') ||
    (tab === 'files' && files !== null && files.length > 0) ||
    (tab === 'text' && sourceText.trim().length >= 50)
  )

  const handleWriteScript = async () => {
    setError(null)
    setNote(null)
    setLoginNeeded(false)

    let url: string | null = null
    if (tab === 'url') {
      url = normalizeWebUrl(webUrl)
      setUrlError(url ? null : WEB_URL_ERROR)
      if (!url) return
      setWebUrl(url)
    }

    try {
      setBusy('script')
      setAudio(null)
      let result = ''
      if (tab === 'url' && url) {
        setStatus('Web sitesi taranıyor...')
        result = await generatePodcastFromUrl(url, duration, 'tr', undefined, (page) => {
          const summary = `${page.pages > 1 ? `${page.pages} sayfa` : '1 sayfa'} okundu, ${page.text.length.toLocaleString('tr-TR')} karakter metin alındı.`
          setNote(summary)
          setStatus(`${summary} Senaryo yazılıyor...`)
        })
      } else if (tab === 'files' && files) {
        setStatus('Dosya okunuyor ve senaryo yazılıyor...')
        result = await generatePodcastFromFiles(files, duration, 'tr')
      } else {
        setStatus('Senaryo yazılıyor...')
        result = await generatePodcastFromText(sourceText, duration, 'tr')
      }
      if (!result.trim()) throw new Error('Podcast metni oluşturulamadı. Farklı bir içerik dene.')
      setScript(result)
    } catch (caught) {
      fail(caught, 'Senaryo oluşturulamadı. Lütfen tekrar dene.')
    } finally {
      setBusy(null)
      setStatus('')
    }
  }

  const handleCreateAudio = async () => {
    if (!script.trim()) return
    setError(null)
    setLoginNeeded(false)
    try {
      setBusy('audio')
      setStatus('Sesler hazırlanıyor...')
      const recording = await generateGeminiPodcastRecording(
        script,
        state.voices.maleVoiceId,
        state.voices.femaleVoiceId,
        (done, total) => setStatus(total ? `Seslendiriliyor: %${Math.round((100 * done) / total)}` : 'Seslendiriliyor...'),
      )
      setAudio({ ...recording, script })
      // Sonuç, sihirbazın adımlarıyla (senaryo, video podcast) paylaşılır.
      setPodcastText(script)
      setPodcastAudioUrl(recording.url, recording.runs)
    } catch (caught) {
      fail(caught, 'Seslendirme tamamlanamadı. Lütfen tekrar dene.')
    } finally {
      setBusy(null)
      setStatus('')
    }
  }

  const tabButton = (id: Tab, label: string, Icon: typeof Globe) => (
    <button
      type="button"
      onClick={() => setTab(id)}
      className={`mr-2 flex items-center gap-2 px-4 py-2 ${tab === id ? 'border-b-2 border-primary text-primary' : 'text-gray-400 hover:text-white'}`}
    >
      <Icon size={16} aria-hidden="true" />
      {label}
    </button>
  )

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold">Podcastler</h1>
        <button
          type="button"
          onClick={() => createRef.current?.scrollIntoView({ behavior: 'smooth' })}
          className="primary-btn flex items-center gap-2"
        >
          <Plus size={16} aria-hidden="true" />
          <span>Yeni Podcast</span>
        </button>
      </div>

      {/* Kayıtlı bölümler */}
      <section aria-labelledby="kayitli-bolumler" className="space-y-3">
        <h2 id="kayitli-bolumler" className="text-xl font-medium">Kayıtlı bölümlerin</h2>
        {needsLogin ? (
          <p className="rounded-lg bg-secondary p-4 text-gray-300">
            Bölümlerini görmek için <a href={loginHref('/podcasts')} className="text-primary underline">giriş yap</a>.
          </p>
        ) : !archive.loading && !archive.archive ? (
          <p className="rounded-lg bg-secondary p-4 text-gray-300">Bölüm arşivi bu kurulumda kapalı. Ürettiğin podcasti aşağıdan indirebilirsin.</p>
        ) : episodes === null ? (
          <p className="flex items-center gap-2 rounded-lg bg-secondary p-4 text-gray-400" role="status">
            <Loader size={16} className="animate-spin" aria-hidden="true" /> Yükleniyor…
          </p>
        ) : episodes.length === 0 ? (
          <p className="rounded-lg bg-secondary p-4 text-gray-300">
            Henüz kayıtlı bölümün yok. Aşağıdan bir podcast üret ve &quot;Bölümlerime kaydet&quot; düğmesiyle arşivine ekle.
          </p>
        ) : (
          <ul className="space-y-2">
            {episodes.map((episode) => (
              <li key={episode.id}>
                <Link href={`/bolumlerim/${encodeURIComponent(episode.id)}`} className="flex items-center gap-3 rounded-lg bg-secondary p-4 transition-colors hover:bg-secondary/70">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-dark text-primary"><Mic size={18} aria-hidden="true" /></span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{episode.title}</span>
                    <span className="block truncate text-sm text-gray-400">{episode.preview}</span>
                  </span>
                  <span className="shrink-0 text-sm text-gray-300">{formatDuration(episode.durationSeconds)}</span>
                  <span className="hidden shrink-0 text-sm text-gray-400 sm:block">{new Date(episode.createdAt).toLocaleDateString('tr-TR')}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Yeni podcast */}
      <section ref={createRef} id="create-podcast" aria-labelledby="yeni-podcast" className="rounded-lg bg-secondary p-6">
        <h2 id="yeni-podcast" className="mb-2 text-2xl font-bold">Yeni Podcast Oluştur</h2>
        <p className="mb-6 text-gray-300">
          Bir web sitesi, dosya ya da metin ver; iki sunuculu senaryo yazılsın ve seslendirilsin. Sunucu kişilikleri ve
          diğer ayarlar için <Link href="/create-podcast" className="text-primary underline">adım adım sihirbazı</Link> kullanabilirsin.
        </p>

        {session.loading ? (
          <p className="flex items-center gap-2 text-gray-400" role="status"><Loader size={16} className="animate-spin" aria-hidden="true" /> Yükleniyor…</p>
        ) : needsLogin ? (
          <div className="rounded-lg border border-primary/40 bg-dark p-5">
            <p className="mb-3 text-gray-200">Podcast üretmek için önce giriş yapmalısın.</p>
            <a href={loginHref('/podcasts')} className="primary-btn">Giriş yap</a>
          </div>
        ) : (
          <>
            <div className="mb-6">
              <label htmlFor="podcast-suresi" className="mb-2 block text-lg font-medium">Podcast Süresi</label>
              <select
                id="podcast-suresi"
                value={duration}
                onChange={(e) => setDuration(Number(e.target.value))}
                className="rounded-lg border border-gray-700 bg-gray-800 px-3 py-2 focus:border-primary focus:outline-none"
              >
                {DURATIONS.map((minutes) => <option key={minutes} value={minutes}>{minutes} dakika</option>)}
              </select>
            </div>

            <div className="mb-6 flex border-b border-gray-700">
              {tabButton('url', 'Web Sitesi', Globe)}
              {tabButton('files', 'Dosyalar', Upload)}
              {tabButton('text', 'Metin', FileText)}
            </div>

            {tab === 'url' && (
              <div className="space-y-2">
                <label htmlFor="web-adresi" className="block text-sm text-gray-400">
                  Web sitesinin ya da sayfanın adresi (ör. postaist.com). Sayfa ve gerekirse aynı sitedeki birkaç sayfa daha okunur.
                </label>
                <input
                  id="web-adresi"
                  type="text"
                  inputMode="url"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  value={webUrl}
                  onChange={(e) => { setWebUrl(e.target.value); if (urlError) setUrlError(null) }}
                  onKeyDown={(e) => { if (e.key === 'Enter' && canWriteScript) handleWriteScript() }}
                  placeholder="postaist.com"
                  className={`w-full rounded-lg border bg-gray-800 px-4 py-2 focus:border-primary focus:outline-none ${urlError ? 'border-red-500' : 'border-gray-700'}`}
                />
                {urlError && <p className="text-sm text-red-400">{urlError}</p>}
              </div>
            )}
            {tab === 'files' && <FileUpload onUpload={setFiles} />}
            {tab === 'text' && (
              <div className="space-y-2">
                <label htmlFor="kaynak-metin" className="block text-sm text-gray-400">Podcast&apos;e dönüştürülecek metin (en az birkaç cümle)</label>
                <textarea
                  id="kaynak-metin"
                  value={sourceText}
                  onChange={(e) => setSourceText(e.target.value)}
                  className="h-48 w-full resize-none rounded-lg border border-gray-700 bg-gray-800 px-4 py-2 focus:border-primary focus:outline-none"
                  placeholder="Metni buraya yaz ya da yapıştır..."
                />
              </div>
            )}

            <div className="mt-4 flex flex-wrap items-center gap-3">
              <button type="button" onClick={handleWriteScript} disabled={!canWriteScript} className="primary-btn gap-2 disabled:cursor-not-allowed disabled:opacity-50">
                {busy === 'script' && <Loader size={16} className="animate-spin" aria-hidden="true" />}
                {script ? 'Senaryoyu yeniden yaz' : 'Senaryoyu yaz'}
              </button>
              {busy && <p className="text-sm text-gray-300" role="status">{status}</p>}
              {!busy && note && <p className="text-sm text-gray-400">{note}</p>}
            </div>

            {error && (
              <div role="alert" className="mt-4 rounded-lg border border-red-500 bg-red-500/15 p-4">
                <p className="text-sm text-red-200">{error}</p>
                {loginNeeded && <a href={loginHref('/podcasts')} className="primary-btn mt-3 inline-flex">Giriş yap</a>}
              </div>
            )}

            {script && (
              <div className="mt-8">
                <label htmlFor="podcast-senaryosu" className="mb-2 block text-xl font-medium">Podcast Senaryosu</label>
                <p className="mb-3 text-sm text-gray-400">Metni düzenleyebilirsin. Her konuşma &quot;Erkek:&quot; ya da &quot;Kadın:&quot; ile başlamalı.</p>
                <textarea
                  id="podcast-senaryosu"
                  value={script}
                  onChange={(e) => setScript(e.target.value)}
                  className="h-72 w-full resize-none rounded-lg border border-gray-700 bg-dark px-4 py-3 font-mono text-sm focus:border-primary focus:outline-none"
                />
                {isGeminiTtsEnabled() ? (
                  <>
                    <GeminiVoicePicker />
                    <div className="mt-4 flex justify-end">
                      <button type="button" onClick={handleCreateAudio} disabled={Boolean(busy) || !script.trim()} className="primary-btn gap-2 disabled:cursor-not-allowed disabled:opacity-50">
                        {busy === 'audio' ? <Loader size={16} className="animate-spin" aria-hidden="true" /> : <Mic size={16} aria-hidden="true" />}
                        {busy === 'audio' ? 'Seslendiriliyor…' : 'Podcast Oluştur'}
                      </button>
                    </div>
                  </>
                ) : (
                  <div className="mt-4 flex justify-end">
                    <Link href="/create-podcast/script" onClick={() => setPodcastText(script)} className="primary-btn gap-2">
                      <Mic size={16} aria-hidden="true" /> Seslendirme adımına geç
                    </Link>
                  </div>
                )}
              </div>
            )}

            {audio && (
              <div className="mt-8 space-y-4">
                <h3 className="text-xl font-medium">Podcast hazır</h3>
                <audio src={audio.url} controls className="w-full" />
                <div className="flex flex-wrap justify-end gap-3">
                  <Link href="/video-podcast" className="rounded-md border border-gray-700 px-4 py-2 hover:border-primary">Videoya dönüştür</Link>
                  <a href={audio.url} download="podcast.wav" className="primary-btn gap-2">
                    <Download size={16} aria-hidden="true" /> Ses kaydını indir
                  </a>
                </div>
                {/* key: yeni kayıt üretilince kart sıfırlanır; yoksa eski kaydın "kaydedildi" durumu yeni kayıtta kalır. */}
                <SaveEpisodeCard key={audio.url} script={audio.script} audioUrl={audio.url} runs={audio.runs} />
              </div>
            )}
          </>
        )}
      </section>
    </div>
  )
}
