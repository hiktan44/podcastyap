'use client'

import { useEffect, useRef, useState } from 'react'

const YT_ORIGIN = 'https://www.youtube-nocookie.com'
export const PODCASTYAP_TOUR_ID = 'm9Qp3u2LHxo'
export const PODCASTYAP_TOUR_DURATION = '5:07'

export const PODCASTYAP_CHAPTERS = [
  { sn: 0, saat: '0:00', baslik: 'Giriş' },
  { sn: 22, saat: '0:22', baslik: 'Ana Sayfa ve Genel Bakış' },
  { sn: 65, saat: '1:05', baslik: 'Hesap Girişi ve Koruma' },
  { sn: 86, saat: '1:26', baslik: 'Podcast Oluşturma Adımları' },
  { sn: 104, saat: '1:44', baslik: 'Süre ve Sunucu Kişilikleri' },
  { sn: 129, saat: '2:09', baslik: 'Ses Seçimi ve Ses Ayarları' },
  { sn: 152, saat: '2:32', baslik: 'İçerik Yükleme ve Yapay Zekâ' },
  { sn: 179, saat: '2:59', baslik: 'Senaryo Düzenleme ve Seslendirme' },
  { sn: 207, saat: '3:27', baslik: 'Podcast Sonuç Ekranı' },
  { sn: 230, saat: '3:50', baslik: 'Video Podcast Stüdyosu' },
  { sn: 255, saat: '4:15', baslik: 'Video Oluşturma ve Çıktı' },
  { sn: 274, saat: '4:34', baslik: 'Mobil Uyumlu Kullanım' },
  { sn: 289, saat: '4:49', baslik: 'Kapanış' },
] as const

export function OzellikTuru() {
  const iframeRef = useRef<HTMLIFrameElement>(null)
  const tvRef = useRef<HTMLDivElement>(null)
  const listRef = useRef<HTMLOListElement>(null)

  const readyRef = useRef(false)
  const playingRef = useRef(false)
  const currentTimeRef = useRef(-1)
  const playerStateRef = useRef(-1)
  const clickSeqRef = useRef(0)

  const [activeSn, setActiveSn] = useState<number | null>(null)
  const [embedSrc, setEmbedSrc] = useState(
    `${YT_ORIGIN}/embed/${PODCASTYAP_TOUR_ID}?rel=0&playsinline=1&enablejsapi=1`
  )
  const [iframeKey, setIframeKey] = useState(0)

  const sendCommand = (payload: Record<string, unknown>) => {
    try {
      iframeRef.current?.contentWindow?.postMessage(JSON.stringify(payload), YT_ORIGIN)
    } catch {
      /* iframe henuz yuklenmemis olabilir */
    }
  }

  const listenHandshake = () => {
    sendCommand({ event: 'listening', id: 1, channel: 'widget' })
  }

  const rebuildFromSecond = (sn: number) => {
    readyRef.current = false
    currentTimeRef.current = -1
    playerStateRef.current = -1
    setEmbedSrc(
      `${YT_ORIGIN}/embed/${PODCASTYAP_TOUR_ID}?rel=0&playsinline=1&enablejsapi=1&autoplay=1&start=${sn}`
    )
    setIframeKey((k) => k + 1)
  }

  const highlightForTime = (sec: number) => {
    let matched: number | null = null
    for (const ch of PODCASTYAP_CHAPTERS) {
      if (ch.sn <= sec) matched = ch.sn
    }
    if (matched === null) return
    setActiveSn(matched)
    const listEl = listRef.current
    const btnEl = listEl?.querySelector<HTMLElement>(`[data-sn="${matched}"]`)
    if (btnEl && listEl && listEl.scrollHeight > listEl.clientHeight) {
      const top = btnEl.offsetTop
      const bottom = top + btnEl.offsetHeight
      if (top < listEl.scrollTop || bottom > listEl.scrollTop + listEl.clientHeight) {
        listEl.scrollTop = Math.max(0, top - listEl.clientHeight / 3)
      }
    }
  }

  useEffect(() => {
    let attempts = 0
    const timer = setInterval(() => {
      if (readyRef.current || ++attempts > 30) {
        clearInterval(timer)
      } else {
        listenHandshake()
      }
    }, 1000)

    const onMessage = (e: MessageEvent) => {
      if (e.origin !== YT_ORIGIN || e.source !== iframeRef.current?.contentWindow) return
      let data: { event?: string; info?: { playerState?: number; currentTime?: number } }
      try {
        data = typeof e.data === 'string' ? JSON.parse(e.data) : e.data
      } catch {
        return
      }
      if (!data || !data.event) return
      if (data.event === 'onReady') readyRef.current = true
      const info = data.info
      if (!info) return
      if (typeof info.playerState === 'number') {
        playerStateRef.current = info.playerState
        if (info.playerState === 1) playingRef.current = true
      }
      if (typeof info.currentTime === 'number') {
        readyRef.current = true
        currentTimeRef.current = info.currentTime
        if (playingRef.current) highlightForTime(Math.floor(info.currentTime))
      }
    }

    window.addEventListener('message', onMessage)
    return () => {
      clearInterval(timer)
      window.removeEventListener('message', onMessage)
    }
  }, [])

  const handleChapterClick = (sn: number) => {
    const seq = ++clickSeqRef.current
    playingRef.current = true
    highlightForTime(sn)
    tvRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })

    if (!readyRef.current) {
      rebuildFromSecond(sn)
      return
    }

    sendCommand({ event: 'command', func: 'seekTo', args: [sn, true] })
    sendCommand({ event: 'command', func: 'playVideo', args: [] })
    setTimeout(() => {
      if (seq !== clickSeqRef.current) return
      const t = currentTimeRef.current
      const st = playerStateRef.current
      const ok = t >= sn - 1 && t < sn + 30 && (st === 1 || st === 3)
      if (!ok) rebuildFromSecond(sn)
    }, 2000)
  }

  return (
    <section id="ozellik-turu" aria-labelledby="ozellik-turu-baslik" className="scroll-mt-20 space-y-6">
      <div className="space-y-2">
        <span className="font-mono text-[11px] uppercase tracking-widest text-primary">Özellik turu</span>
        <h2 id="ozellik-turu-baslik" className="text-2xl font-semibold text-foreground md:text-[1.75rem]">
          Podcastyap&apos;ın tamamı, adım adım
        </h2>
        <p className="max-w-[60ch] text-sm leading-relaxed text-gray-300 md:text-base">
          Hesap girişinden iki sunuculu yapay zekâ senaryosuna, seslendirme ayarlarına ve video podcast stüdyosuna kadar tüm adımlar gerçek ekranlarda gösteriliyor. İstediğiniz bölüme tıklayıp doğrudan o dakikaya geçebilirsiniz.
        </p>
      </div>

      <div className="grid items-stretch gap-5 lg:grid-cols-[minmax(0,1.7fr)_minmax(280px,1fr)]">
        <div
          ref={tvRef}
          className="flex min-w-0 flex-col overflow-hidden rounded-xl border border-border bg-secondary shadow-xl"
        >
          <div className="flex items-center gap-2.5 border-b border-border/70 px-4 py-2.5 text-xs text-gray-300">
            <span className="rounded bg-red-600 px-2 py-0.5 font-bold tracking-wider text-white">TANITIM</span>
            <span>Podcastyap kullanım turu · tüm özellikler</span>
          </div>
          <div className="relative aspect-video w-full bg-black">
            <iframe
              key={iframeKey}
              ref={iframeRef}
              src={embedSrc}
              title="Podcastyap kullanım turu videosu (YouTube)"
              allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
              allowFullScreen
              referrerPolicy="strict-origin-when-cross-origin"
              loading="lazy"
              onLoad={listenHandshake}
              className="block h-full w-full border-0"
            />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/70 px-4 py-2.5 text-xs text-gray-400">
            <span>Video YouTube&apos;da oynar · Türkçe anlatım</span>
            <a
              href={`https://youtu.be/${PODCASTYAP_TOUR_ID}`}
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-primary hover:underline"
            >
              YouTube&apos;da izle <span aria-hidden="true">↗</span>
            </a>
          </div>
        </div>

        <div className="flex min-h-[340px] flex-col overflow-hidden rounded-xl border border-border bg-secondary">
          <div className="flex items-baseline justify-between gap-2 border-b border-border/70 px-4 py-3">
            <h3 id="ozellik-turu-bolumler" className="text-sm font-semibold text-foreground">
              Bölümler
            </h3>
            <span className="text-xs text-gray-400">
              {PODCASTYAP_CHAPTERS.length} bölüm · {PODCASTYAP_TOUR_DURATION}
            </span>
          </div>
          <div className="relative flex-1 min-h-0">
            <ol
              ref={listRef}
              aria-labelledby="ozellik-turu-bolumler"
              className="inset-0 space-y-1 overflow-y-auto p-2 lg:absolute"
            >
              {PODCASTYAP_CHAPTERS.map((ch) => {
                const isActive = activeSn === ch.sn
                return (
                  <li key={ch.sn}>
                    <button
                      type="button"
                      data-sn={ch.sn}
                      aria-current={isActive ? 'true' : undefined}
                      onClick={() => handleChapterClick(ch.sn)}
                      className={`flex w-full items-baseline gap-3 rounded-lg px-3 py-2 text-left text-xs transition-colors ${
                        isActive
                          ? 'bg-primary/20 font-semibold text-foreground ring-1 ring-primary/50'
                          : 'text-gray-300 hover:bg-white/5 hover:text-foreground'
                      }`}
                    >
                      <span className="shrink-0 font-mono text-[11px] text-primary">{ch.saat}</span>
                      <span className="leading-snug">{ch.baslik}</span>
                    </button>
                  </li>
                )
              })}
            </ol>
          </div>
        </div>
      </div>
    </section>
  )
}
