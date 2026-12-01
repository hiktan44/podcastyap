import { createHash } from 'node:crypto'
import { parseDialogTurns } from '@/services/gemini-tts'
import { maxVideoScriptLength, videoAvatars, type VideoJobStatus } from '@/lib/video-avatars'
import { fetchWithTimeout } from '@/server/guard'

const TURKISH_VOICES = {
  male: '597ff05c536d460c83c8bee885d6f0ad',
  female: 'EqyAD9uep4z8gp6G20uF',
}

const VIDEO_ENDPOINT = 'https://api.heygen.com/v3/videos'
const SCENE_LIMIT = 50
const SCENE_CHAR_LIMIT = 2200

export const videoJobIdPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/

export class VideoPodcastError extends Error {
  constructor(message: string, public readonly status: number, public readonly definitive = false) {
    super(message)
  }
}

export function parseVideoRequest(body: unknown) {
  const { requestId, title, script, maleAvatar, femaleAvatar } = (body ?? {}) as Record<string, unknown>
  if (typeof requestId !== 'string' || !videoJobIdPattern.test(requestId)) {
    throw new VideoPodcastError('İstek kimliği geçersiz.', 400)
  }
  if (typeof title !== 'string' || title.trim().length === 0 || title.trim().length > 100) {
    throw new VideoPodcastError('Bölüm başlığı 1–100 karakter olmalı.', 400)
  }
  if (typeof script !== 'string' || script.length > maxVideoScriptLength) {
    throw new VideoPodcastError('Senaryo en fazla 15.000 karakter olabilir.', 400)
  }

  const male = videoAvatars.find((avatar) => avatar.id === maleAvatar && avatar.speaker === 'male')
  const female = videoAvatars.find((avatar) => avatar.id === femaleAvatar && avatar.speaker === 'female')
  if (!male || !female) {
    throw new VideoPodcastError('İki sunucu için de bir görünüm seçin.', 400)
  }

  const turns = parseDialogTurns(script)
  if (!turns.some((turn) => turn.speaker === 'male') || !turns.some((turn) => turn.speaker === 'female')) {
    throw new VideoPodcastError('Senaryoda hem Erkek: hem Kadın: satırları bulunmalı.', 400)
  }
  if (turns.length > SCENE_LIMIT || turns.some((turn) => turn.text.length > SCENE_CHAR_LIMIT)) {
    throw new VideoPodcastError('En fazla 50 konuşma sırası kullanın. Her sıra en fazla 2.200 karakter olabilir.', 400)
  }

  const normalizedTitle = title.trim()
  const payload = {
    type: 'studio',
    title: normalizedTitle,
    resolution: '1080p',
    aspect_ratio: '16:9',
    scenes: turns.map(({ speaker, text }) => ({
      type: 'avatar_video',
      input: {
        type: 'avatar',
        avatar_id: speaker === 'male' ? male.heygenId : female.heygenId,
        engine: { type: 'heygen-avatar-6-turbo' },
        script: text,
        voice_id: TURKISH_VOICES[speaker],
        voice_settings: { engine_settings: { engine_type: 'heygen_voice', model: 'heygen-voice-1' } },
      },
    })),
  }

  return {
    requestId,
    title: normalizedTitle,
    payload,
    inputHash: createHash('sha256').update(JSON.stringify(payload)).digest('hex'),
  }
}

interface HeyGenVideo {
  video_id?: string
  status?: string
  video_url?: string
}

async function heygenRequest(key: string, path: string, request?: { body: unknown; idempotencyKey: string }) {
  let response: Response
  try {
    response = await fetchWithTimeout(VIDEO_ENDPOINT + path, {
      method: request ? 'POST' : 'GET',
      headers: {
        'x-api-key': key,
        ...(request && { 'Content-Type': 'application/json', 'Idempotency-Key': request.idempotencyKey }),
      },
      body: request ? JSON.stringify(request.body) : undefined,
      cache: 'no-store',
      redirect: 'error',
    }, 25000)
  } catch {
    throw new VideoPodcastError('Video sağlayıcısına ulaşılamadı. Aynı isteği tekrar kontrol edebilirsiniz.', 502)
  }

  const result = await response.json().catch(() => ({}))
  if (!response.ok) {
    console.warn('[video-podcast] HeyGen response', response.status, result.error?.code)
    if (response.status === 401 || response.status === 402 || response.status === 403) {
      throw new VideoPodcastError('Video sağlayıcısı şu an üretime açık değil.', 503, true)
    }
    if (response.status === 429) {
      throw new VideoPodcastError('Video sağlayıcısı yoğun. Biraz sonra tekrar deneyin.', 429)
    }
    if (response.status === 400 || response.status === 422) {
      throw new VideoPodcastError('Video sağlayıcısı sahneleri kabul etmedi.', 422, true)
    }
    throw new VideoPodcastError('Video sağlayıcısı henüz yanıt vermedi. Biraz sonra tekrar deneyin.', 502)
  }
  return (result.data ?? result) as HeyGenVideo
}

export async function submitHeyGenVideo(key: string, input: ReturnType<typeof parseVideoRequest>) {
  const result = await heygenRequest(key, '', { body: input.payload, idempotencyKey: input.requestId })
  if (typeof result.video_id !== 'string' || !result.video_id) {
    throw new VideoPodcastError('Video sağlayıcısı henüz bir iş kimliği döndürmedi.', 502)
  }
  return result.video_id
}

export async function fetchHeyGenVideo(key: string, providerId: string) {
  const result = await heygenRequest(key, '/' + encodeURIComponent(providerId))
  let status: VideoJobStatus = 'processing'
  if (result.status === 'failed' || result.status === 'cancelled') status = 'failed'
  if (result.status === 'completed' && result.video_url?.startsWith('https://')) status = 'completed'
  return { status, videoUrl: status === 'completed' ? result.video_url : undefined }
}
