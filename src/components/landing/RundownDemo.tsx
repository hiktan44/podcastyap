'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { RotateCcw } from 'lucide-react'
import { SAMPLES, timecode } from './samples'

const LINE_DELAY_MS = 1100

function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false)
  useEffect(() => {
    const query = window.matchMedia('(prefers-reduced-motion: reduce)')
    setReduced(query.matches)
    const onChange = () => setReduced(query.matches)
    query.addEventListener('change', onChange)
    return () => query.removeEventListener('change', onChange)
  }, [])
  return reduced
}

/**
 * Ana sayfanın imza öğesi: kaynak metin → iki sunuculu senaryo. Satırlar görünür olunca sırayla "yayına girer".
 * Hareket azaltılmışsa tüm satırlar hemen görünür.
 */
export function RundownDemo() {
  const [active, setActive] = useState(0)
  const [shown, setShown] = useState(0)
  const [visible, setVisible] = useState(false)
  const [runId, setRunId] = useState(0)
  const reduced = usePrefersReducedMotion()
  const rootRef = useRef<HTMLDivElement>(null)
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([])
  const sample = SAMPLES[active]
  const total = sample.lines.length
  const playing = visible && !reduced && shown < total

  useEffect(() => {
    const node = rootRef.current
    if (!node) return
    const observer = new IntersectionObserver(([entry]) => entry.isIntersecting && setVisible(true), { threshold: 0.35 })
    observer.observe(node)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    if (!visible) return
    if (reduced) {
      setShown(total)
      return
    }
    setShown(0)
    let count = 0
    const timer = window.setInterval(() => {
      count += 1
      setShown(count)
      if (count >= total) window.clearInterval(timer)
    }, LINE_DELAY_MS)
    return () => window.clearInterval(timer)
  }, [visible, reduced, active, runId, total])

  const select = useCallback((index: number) => {
    setActive(index)
    setRunId((n) => n + 1)
  }, [])

  const onTabKey = (event: React.KeyboardEvent, index: number) => {
    const delta = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0
    if (!delta) return
    event.preventDefault()
    const next = (index + delta + SAMPLES.length) % SAMPLES.length
    select(next)
    tabRefs.current[next]?.focus()
  }

  return (
    <div ref={rootRef} className="overflow-hidden rounded-lg border border-border bg-secondary">
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 border-b border-border px-4 py-2.5">
        <div role="tablist" aria-label="Örnek kaynak" className="flex flex-wrap gap-1">
          {SAMPLES.map((s, i) => (
            <button
              key={s.id}
              ref={(el) => { tabRefs.current[i] = el }}
              role="tab"
              id={`kaynak-${s.id}`}
              aria-selected={i === active}
              aria-controls="yayin-akisi"
              tabIndex={i === active ? 0 : -1}
              onClick={() => select(i)}
              onKeyDown={(e) => onTabKey(e, i)}
              className={`rounded px-2.5 py-1 text-sm transition-colors ${
                i === active ? 'bg-background text-foreground' : 'text-gray-400 hover:text-foreground'
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>
        <span className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-widest text-gray-400">
          <span className={`vu-meter ${playing ? '' : 'opacity-40 [&_span]:[animation-play-state:paused]'}`} aria-hidden="true">
            <span /><span /><span /><span /><span />
          </span>
          {playing ? 'Yazılıyor' : 'Örnek çıktı'}
        </span>
      </div>

      <div className="border-b border-border bg-background/60 px-4 py-3">
        <p className="font-mono text-[11px] uppercase tracking-widest text-gray-400">Kaynak · {sample.kind}</p>
        <p className="mt-1 text-sm leading-relaxed text-gray-300">{sample.source}</p>
      </div>

      <ol id="yayin-akisi" role="tabpanel" aria-labelledby={`kaynak-${sample.id}`} aria-live="polite" className="min-h-[19rem] space-y-1 px-2 py-3">
        {sample.lines.map((line, i) => {
          const on = i < shown
          return (
            <li
              key={`${sample.id}-${runId}-${i}`}
              aria-hidden={!on}
              className={`grid grid-cols-[auto_1fr] items-baseline gap-x-2 gap-y-0.5 rounded sm:grid-cols-[4.75rem_3.75rem_1fr] px-2 py-1.5 transition-all duration-500 motion-reduce:transition-none ${
                on ? 'translate-y-0 opacity-100' : 'translate-y-1 opacity-0'
              } ${i === shown - 1 && playing ? 'bg-primary/10' : ''}`}
            >
              <span className="font-mono text-xs tabular-nums text-gray-500">{timecode(line.at)}</span>
              <span className={`font-mono text-xs font-semibold uppercase tracking-wide ${line.speaker === 'Murat' ? 'text-primary' : 'text-sky-300'}`}>
                {line.speaker}
              </span>
              <span className="col-span-2 text-[15px] leading-snug text-foreground sm:col-span-1">{line.text}</span>
            </li>
          )
        })}
      </ol>

      <div className="flex items-center justify-between border-t border-border px-4 py-2.5 text-xs text-gray-400">
        <span>Senaryoyu üretimden önce düzenleyebilirsin.</span>
        <button
          type="button"
          onClick={() => setRunId((n) => n + 1)}
          className="flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded px-2 py-1 text-gray-300 hover:bg-gray-800 hover:text-foreground"
        >
          <RotateCcw size={13} aria-hidden="true" /> Tekrar oynat
        </button>
      </div>
    </div>
  )
}
