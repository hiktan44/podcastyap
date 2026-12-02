// İSTEMCİ TARAFI: Bölüm arşivi ve bölüm içi anlamsal arama. Bu dosyada hiçbir anahtar YOK;
// tüm işler kendi sunucumuzdaki /api/episodes ve /api/semantic uçlarında yapılır.

'use client'

import { useEffect, useState } from 'react'
import { buildEpisodeTimeline, type EpisodeSegment, type TimingKind } from '@/lib/episode-timeline'
import { isWav, parseWav, type PodcastAudioRun } from '@/lib/wav'

/** Sunucudaki parça boyutuyla aynı olmalı (src/server/episodes.ts AUDIO_PART_BYTES). */
const AUDIO_PART_BYTES = 4 * 1024 * 1024

export interface ArchiveStatus {
  archive: boolean
  semantic: boolean
  signedIn: boolean
}

export interface EpisodeSummary {
  id: string
  title: string
  durationSeconds: number
  timing: TimingKind
  audioReady: boolean
  createdAt: string
  preview: string
}

export interface EpisodeDetail extends EpisodeSummary {
  segments: EpisodeSegment[]
  audioMime: string | null
  audioBytes: number
}

export interface SearchMoment {
  start: number
  end: number
  text: string
  score: number
  segment: number
}

export interface SearchResult {
  id: string
  title: string
  score: number
  durationSeconds: number
  moments: SearchMoment[]
}

const CLOSED: ArchiveStatus = { archive: false, semantic: false, signedIn: false }
let statusRequest: Promise<ArchiveStatus> | null = null

/** Özellik açık mı (anahtar yoksa her şey kapalı ve yeni öğeler görünmez). Hata olursa kapalı sayılır. */
export function getArchiveStatus(refresh = false): Promise<ArchiveStatus> {
  if (!statusRequest || refresh) {
    statusRequest = fetch('/api/episodes/status', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : CLOSED))
      .then((data: Partial<ArchiveStatus>) => ({ archive: Boolean(data.archive), semantic: Boolean(data.semantic), signedIn: Boolean(data.signedIn) }))
      .catch(() => CLOSED)
  }
  return statusRequest
}

export function useArchiveStatus(): ArchiveStatus & { loading: boolean } {
  const [state, setState] = useState<ArchiveStatus & { loading: boolean }>({ ...CLOSED, loading: true })
  useEffect(() => {
    let alive = true
    getArchiveStatus().then((status) => alive && setState({ ...status, loading: false }))
    return () => { alive = false }
  }, [])
  return state
}

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, { cache: 'no-store', ...init })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) {
    const error = new Error(data?.error || `İstek başarısız (${res.status})`) as Error & { status?: number }
    error.status = res.status
    throw error
  }
  return data as T
}

function audioDuration(url: string): Promise<number> {
  return new Promise((resolve) => {
    const audio = new Audio()
    audio.preload = 'metadata'
    audio.onloadedmetadata = () => resolve(Number.isFinite(audio.duration) ? audio.duration : 0)
    audio.onerror = () => resolve(0)
    audio.src = url
  })
}

export interface SaveEpisodeInput {
  title: string
  script: string
  audioUrl: string
  runs?: PodcastAudioRun[]
}

/** Bölümü kaydeder: önce senaryo ve zaman damgaları, sonra ses kaydı 4 MB'lık parçalarla. */
export async function saveEpisode(input: SaveEpisodeInput, onProgress?: (percent: number) => void): Promise<string> {
  onProgress?.(5)
  const blob = await (await fetch(input.audioUrl)).blob()
  const bytes = new Uint8Array(await blob.arrayBuffer())
  let durationSeconds = 0
  let bytesPerSecond = 0
  let audioMime = blob.type || 'audio/mpeg'
  if (isWav(bytes)) {
    const { format, data } = parseWav(bytes)
    bytesPerSecond = format.sampleRate * format.channels * format.bitsPerSample / 8
    durationSeconds = bytesPerSecond > 0 ? data.length / bytesPerSecond : 0
    audioMime = 'audio/wav'
  } else {
    durationSeconds = await audioDuration(input.audioUrl)
  }
  const { segments, timing } = buildEpisodeTimeline(input.script, durationSeconds, input.runs ?? [], bytesPerSecond)
  if (segments.length === 0) throw new Error('Senaryoda konuşma bulunamadı.')

  const { id } = await request<{ id: string }>('/api/episodes', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      title: input.title, script: input.script, segments, timing,
      durationSeconds: Math.round(durationSeconds * 100) / 100,
      audioMime, audioBytes: bytes.length,
    }),
  })
  onProgress?.(15)

  const parts = Math.ceil(bytes.length / AUDIO_PART_BYTES)
  for (let part = 0; part < parts; part++) {
    const body = bytes.subarray(part * AUDIO_PART_BYTES, Math.min(bytes.length, (part + 1) * AUDIO_PART_BYTES))
    let attempt = 0
    for (;;) {
      try {
        await request(`/api/episodes/${id}/audio?part=${part}`, {
          method: 'PUT', headers: { 'Content-Type': 'application/octet-stream' }, body: body as BodyInit,
        })
        break
      } catch (error) {
        if (++attempt >= 3) throw error
        await new Promise((resolve) => setTimeout(resolve, 1000 * attempt))
      }
    }
    onProgress?.(15 + Math.round(85 * (part + 1) / parts))
  }
  return id
}

export const listEpisodes = () => request<{ episodes: EpisodeSummary[] }>('/api/episodes').then((d) => d.episodes)
export const getEpisode = (id: string) => request<{ episode: EpisodeDetail }>(`/api/episodes/${encodeURIComponent(id)}`).then((d) => d.episode)
export const deleteEpisode = (id: string) => request(`/api/episodes/${encodeURIComponent(id)}`, { method: 'DELETE' })
export const episodeAudioUrl = (id: string) => `/api/episodes/${encodeURIComponent(id)}/audio`

export function searchEpisodes(query: string, limit = 8) {
  return request<{ results: SearchResult[]; fallback: boolean; match: 'semantic' | 'keyword' }>('/api/semantic/search', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ query, limit }),
  })
}

export function similarEpisodes(id: string, limit = 4) {
  return request<{ results: Array<{ id: string; title: string; score: number; durationSeconds: number }> }>(
    `/api/semantic/similar/${encodeURIComponent(id)}?limit=${limit}`).then((d) => d.results)
}

/** Bölüm sayfasında belirli saniyeden açan bağlantı. */
export const momentHref = (id: string, seconds: number) => `/bolumlerim/${encodeURIComponent(id)}?t=${Math.floor(seconds * 10) / 10}`

/** Senaryodan varsayılan bölüm adı: ilk konuşmanın ilk cümlesi. */
export function suggestTitle(script: string): string {
  const firstLine = script.split('\n').map((l) => l.replace(/^\s*\**\s*(erkek|kad[ıi]n)\s*\**\s*:\s*\**/i, '').trim()).find(Boolean) ?? ''
  const sentence = firstLine.split(/(?<=[.!?])\s/)[0] ?? ''
  const title = sentence.length > 80 ? `${sentence.slice(0, 77).trimEnd()}...` : sentence
  return title || `Podcast ${new Date().toLocaleDateString('tr-TR')}`
}
