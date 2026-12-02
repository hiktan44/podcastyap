'use client'

import { Suspense, useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { Clock, Loader, Mic, Play, Search, Sparkles, Trash2 } from 'lucide-react'
import { CenterLoader, Notice } from '@/components/features/EpisodeUi'
import { formatTimestamp } from '@/lib/episode-timeline'
import {
  deleteEpisode, listEpisodes, momentHref, searchEpisodes, useArchiveStatus,
  type EpisodeSummary, type SearchResult,
} from '@/services/episodes-client'

const EXAMPLES = ['faiz kararları', 'uyku ve sağlık', 'yapay zekânın işlere etkisi']

function Episodes() {
  const status = useArchiveStatus()
  const router = useRouter()
  const params = useSearchParams()
  const q = params.get('q') ?? ''
  const [query, setQuery] = useState(q)
  const [episodes, setEpisodes] = useState<EpisodeSummary[] | null>(null)
  const [listError, setListError] = useState<string | null>(null)
  const [results, setResults] = useState<SearchResult[] | null>(null)
  const [note, setNote] = useState<string | null>(null)
  const [searching, setSearching] = useState(false)
  const [searchError, setSearchError] = useState<string | null>(null)

  const ready = !status.loading && status.archive && status.signedIn

  useEffect(() => {
    if (!ready) return
    listEpisodes().then(setEpisodes).catch((e) => setListError(e instanceof Error ? e.message : 'Bölümler okunamadı.'))
  }, [ready])

  const runSearch = useCallback(async (text: string) => {
    setSearchError(null)
    setNote(null)
    if (!text) { setResults(null); return }
    setSearching(true)
    try {
      const data = await searchEpisodes(text)
      setResults(data.results)
      if (data.fallback) setNote('Akıllı arama şu an yanıt vermiyor; kelime araması yapıldı.')
      else if (data.match === 'keyword' && data.results.length > 0) setNote('Anlamca yakın bir an bulunamadı; kelimenin geçtiği yerler gösteriliyor.')
    } catch (e) {
      setResults(null)
      setSearchError(e instanceof Error ? e.message : 'Arama yapılamadı.')
    } finally {
      setSearching(false)
    }
  }, [])

  useEffect(() => {
    setQuery(q)
    if (ready && status.semantic) runSearch(q.trim())
  }, [q, ready, status.semantic, runSearch])

  const submit = (event: React.FormEvent) => {
    event.preventDefault()
    const text = query.replace(/\s+/g, ' ').trim()
    router.replace(text ? `/bolumlerim?q=${encodeURIComponent(text)}` : '/bolumlerim')
  }

  const remove = async (episode: EpisodeSummary) => {
    if (!window.confirm(`“${episode.title}” bölümü ve ses kaydı silinsin mi?`)) return
    try {
      await deleteEpisode(episode.id)
      setEpisodes((list) => list?.filter((e) => e.id !== episode.id) ?? null)
      setResults((list) => list?.filter((r) => r.id !== episode.id) ?? null)
    } catch (e) {
      window.alert(e instanceof Error ? e.message : 'Bölüm silinemedi.')
    }
  }

  if (status.loading) return <CenterLoader />
  if (!status.archive) {
    return (
      <Notice title="Bölüm arşivi henüz etkin değil" text="Bu özellik açıldığında kaydettiğin bölümler burada listelenecek.">
        <Link href="/create-podcast" className="primary-btn">Podcast oluştur</Link>
      </Notice>
    )
  }
  if (!status.signedIn) {
    return (
      <Notice title="Bölümlerini görmek için giriş yap" text="Kaydettiğin bölümler hesabına bağlıdır; yalnız sen görebilirsin.">
        <Link href="/giris?next=/bolumlerim" className="primary-btn">Giriş yap</Link>
      </Notice>
    )
  }

  const localFilter = !status.semantic && query.trim()
    ? (episodes ?? []).filter((e) => `${e.title} ${e.preview}`.toLocaleLowerCase('tr').includes(query.trim().toLocaleLowerCase('tr')))
    : episodes

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold">Bölümlerim</h1>
          <p className="mt-1 text-gray-400">Kaydettiğin podcast bölümleri ve içlerinde konuşulan her şey.</p>
        </div>
        <Link href="/create-podcast" className="primary-btn gap-2">
          <Mic size={16} aria-hidden="true" />
          Yeni Podcast
        </Link>
      </div>

      <section className="rounded-lg bg-secondary p-6" aria-labelledby="bolum-arama">
        <h2 id="bolum-arama" className="mb-1 flex items-center gap-2 text-lg font-medium">
          {status.semantic && <Sparkles size={18} className="text-primary" aria-hidden="true" />}
          {status.semantic ? 'Hangi bölümde ne konuşuldu?' : 'Bölümlerde ara'}
        </h2>
        <p className="mb-4 text-sm text-gray-400">
          {status.semantic
            ? 'Konuyu kendi cümlelerinle yaz; aynı kelimeler geçmese de anlamca yakın anları bulur ve o saniyeden açar.'
            : 'Bölüm adına ya da ilk cümlesine göre filtreler.'}
        </p>
        <form onSubmit={submit} className="flex flex-col gap-3 sm:flex-row" role="search">
          <div className="relative flex-1">
            <label htmlFor="bolum-sorgu" className="sr-only">Arama</label>
            <input
              id="bolum-sorgu"
              value={query}
              maxLength={500}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={status.semantic ? 'Örn. faiz artışı kredi borçlarını nasıl etkiler?' : 'Bölüm ara'}
              className="w-full rounded-lg border border-gray-700 bg-gray-800/50 px-4 py-2 pl-10 text-gray-100 focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
            />
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-500" aria-hidden="true" />
          </div>
          {status.semantic && (
            <button type="submit" disabled={searching} className="primary-btn gap-2 disabled:opacity-60">
              {searching ? <Loader size={16} className="animate-spin" aria-hidden="true" /> : <Search size={16} aria-hidden="true" />}
              Ara
            </button>
          )}
        </form>
        {status.semantic && !q && (
          <div className="mt-3 flex flex-wrap gap-2 text-sm">
            {EXAMPLES.map((example) => (
              <button key={example} type="button" onClick={() => router.replace(`/bolumlerim?q=${encodeURIComponent(example)}`)}
                className="rounded-full border border-gray-700 px-3 py-1 text-gray-300 hover:border-primary hover:text-primary">
                {example}
              </button>
            ))}
          </div>
        )}

        {searchError && <p role="alert" className="mt-4 text-sm text-red-300">{searchError}</p>}
        {searching && <p className="mt-4 text-sm text-gray-400" role="status">Bölümler taranıyor...</p>}
        {!searching && results && (
          <div className="mt-6 space-y-4" aria-live="polite">
            {note && <p className="text-sm text-gray-400">{note}</p>}
            {results.length === 0 ? (
              <p className="rounded-lg border border-gray-800 p-4 text-gray-300">
                “{q}” ile ilgili bir an bulunamadı. Farklı kelimelerle ya da daha genel bir konuyla dene.
              </p>
            ) : results.map((result) => (
              <article key={result.id} className="rounded-lg border border-gray-800 bg-dark p-4">
                <div className="mb-3 flex items-center justify-between gap-3">
                  <Link href={`/bolumlerim/${result.id}`} className="font-semibold hover:text-primary">{result.title}</Link>
                  {result.durationSeconds > 0 && <span className="shrink-0 text-xs text-gray-400">{formatTimestamp(result.durationSeconds)}</span>}
                </div>
                <ul className="space-y-2">
                  {result.moments.map((moment) => (
                    <li key={`${moment.start}-${moment.segment}`}>
                      <Link href={momentHref(result.id, moment.start)}
                        className="group flex items-start gap-3 rounded-md p-2 hover:bg-gray-800">
                        <span className="inline-flex shrink-0 items-center gap-1 rounded-md bg-primary/15 px-2 py-0.5 font-mono text-sm text-primary">
                          <Play size={12} aria-hidden="true" />
                          {formatTimestamp(moment.start)}
                        </span>
                        <span className="line-clamp-2 text-sm text-gray-300 group-hover:text-gray-100">{moment.text}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </article>
            ))}
          </div>
        )}
      </section>

      <section aria-labelledby="bolum-listesi">
        <h2 id="bolum-listesi" className="mb-4 text-lg font-medium">Tüm bölümler</h2>
        {listError && <p role="alert" className="text-sm text-red-300">{listError}</p>}
        {!episodes && !listError && <CenterLoader />}
        {localFilter && localFilter.length === 0 && (
          <div className="rounded-lg bg-secondary p-6 text-gray-300">
            {episodes?.length ? 'Aramana uyan bölüm yok.' : 'Henüz kayıtlı bölüm yok. Bir podcast oluşturup sonuç ekranında “Bölümlerime kaydet” düğmesine bas.'}
          </div>
        )}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {localFilter?.map((episode) => (
            <article key={episode.id} className="flex flex-col rounded-lg bg-secondary p-5">
              <Link href={`/bolumlerim/${episode.id}`} className="font-semibold hover:text-primary">{episode.title}</Link>
              <div className="mt-1 flex items-center gap-2 text-xs text-gray-400">
                <span>{new Date(episode.createdAt).toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric' })}</span>
                {episode.durationSeconds > 0 && (<><span aria-hidden="true">•</span><Clock size={12} aria-hidden="true" /><span>{formatTimestamp(episode.durationSeconds)}</span></>)}
              </div>
              <p className="mt-3 line-clamp-2 flex-1 text-sm text-gray-300">{episode.preview}</p>
              <div className="mt-4 flex items-center justify-between">
                <Link href={`/bolumlerim/${episode.id}`} className="inline-flex items-center gap-2 text-sm font-medium text-primary hover:underline">
                  <Play size={14} aria-hidden="true" />
                  Dinle
                </Link>
                <button type="button" onClick={() => remove(episode)} aria-label={`${episode.title} bölümünü sil`}
                  className="rounded-md p-2 text-gray-400 hover:bg-gray-800 hover:text-red-300">
                  <Trash2 size={16} aria-hidden="true" />
                </button>
              </div>
            </article>
          ))}
        </div>
      </section>
    </div>
  )
}

export default function BolumlerimPage() {
  return (
    <Suspense fallback={<CenterLoader />}>
      <Episodes />
    </Suspense>
  )
}
