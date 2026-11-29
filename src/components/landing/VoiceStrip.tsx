'use client'

import { useMemo, useState } from 'react'
import {
  DEFAULT_GEMINI_FEMALE_VOICE,
  DEFAULT_GEMINI_MALE_VOICE,
  GEMINI_VOICES,
} from '@/lib/gemini-voices'

type Filter = 'Tümü' | 'Erkek' | 'Kadın'
const FILTERS: Filter[] = ['Tümü', 'Erkek', 'Kadın']

const DEFAULT_ROLE: Record<string, string> = {
  [DEFAULT_GEMINI_MALE_VOICE]: 'Murat',
  [DEFAULT_GEMINI_FEMALE_VOICE]: 'Elif',
}

/** Ses kataloğu: dinletme yok (her dinletme ücretli bir istek), yalnızca karakter tarifleri. */
export function VoiceStrip() {
  const [filter, setFilter] = useState<Filter>('Tümü')
  const voices = useMemo(
    () => (filter === 'Tümü' ? GEMINI_VOICES : GEMINI_VOICES.filter((v) => v.gender === filter)),
    [filter],
  )

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div role="group" aria-label="Seslere süz" className="inline-flex rounded-md border border-border p-0.5">
          {FILTERS.map((f) => (
            <button
              key={f}
              type="button"
              aria-pressed={filter === f}
              onClick={() => setFilter(f)}
              className={`rounded px-3 py-1 text-sm transition-colors ${
                filter === f ? 'bg-primary text-primary-foreground' : 'text-gray-300 hover:text-foreground'
              }`}
            >
              {f}
            </button>
          ))}
        </div>
        <p className="font-mono text-xs text-gray-400" aria-live="polite">
          {voices.length} ses
        </p>
      </div>

      <ul className="grid grid-cols-2 gap-x-6 md:grid-cols-3 lg:grid-cols-4">
        {voices.map((voice) => {
          const role = DEFAULT_ROLE[voice.id]
          return (
            <li key={voice.id} className="flex items-baseline justify-between gap-2 border-b border-border py-2">
              <span className="min-w-0">
                <span className="block truncate text-sm font-medium text-foreground">{voice.name}</span>
                <span className="block text-xs text-gray-400">
                  {voice.gender} · {voice.description}
                </span>
              </span>
              {role && (
                <span className="shrink-0 rounded-sm bg-primary/15 px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-wider text-primary">
                  {role}
                </span>
              )}
            </li>
          )
        })}
      </ul>
    </div>
  )
}
