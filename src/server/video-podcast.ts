import { createHash } from 'node:crypto'
import { parseDialogTurns } from '@/services/gemini-tts'
import { maxVideoScriptLength, type VideoJobStatus } from '@/lib/video-avatars'
import { fetchWithTimeout } from '@/server/guard'
import { resolveAvatarChoice } from '@/server/heygen-catalog'
import { readAudioAsset } from '@/server/video-audio-assets'
import { MAX_VIDEO_AUDIO_SECONDS, VIDEO_SCENE_LIMIT } from '@/lib/podcast-video-audio'
import type { VideoSpeaker } from '@/lib/video-avatars'

const TURKISH_VOICES = {
  male: '597ff05c536d460c83c8bee885d6f0ad',
  female: 'EqyAD9uep4z8gp6G20uF',
}

const VIDEO_ENDPOINT = 'https://api.heygen.com/v3/videos'
const SCENE_CHAR_LIMIT = 2200

export const videoJobIdPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/

export class VideoPodcastError extends Error {
  constructor(message: string, public readonly status: number, public readonly definitive = false) {
    super(message)
  }
}

export function parseVideoRequest(body: unknown, owner: string) {
  const { requestId, title, script, maleAvatar, femaleAvatar, audioScenes } = (body ?? {}) as Record<string, unknown>
  if (typeof requestId !== 'string' || !videoJobIdPattern.test(requestId)) {
    throw new VideoPodcastError('İstek kimliği geçersiz.', 400)
  }
  if (typeof title !== 'string' || title.trim().length === 0 || title.trim().length > 100) {
    throw new VideoPodcastError('Bölüm başlığı 1–100 karakter olmalı.', 400)
  }
  const male = resolveAvatarChoice(maleAvatar, 'male')
  const female = resolveAvatarChoice(femaleAvatar, 'female')
  if (!male || !female) {
    throw new VideoPodcastError('İki sunucu için de bir görünüm seçin.', 400)
  }

  const scenes = audioScenes === undefined ? scriptScenes(script) : originalAudioScenes(audioScenes, owner)
  if (!scenes.some((scene) => scene.speaker === 'male') || !scenes.some((scene) => scene.speaker === 'female')) {
    throw new VideoPodcastError('Videoda iki sunucunun da konuşması gerekiyor.', 400)
  }

  const normalizedTitle = title.trim()
  const payload = {
    type: 'studio',
    title: normalizedTitle,
    resolution: '1080p',
    aspect_ratio: '16:9',
    scenes: scenes.map(({ speaker, source }) => ({
      type: 'avatar_video',
      input: {
        type: 'avatar',
        avatar_id: speaker === 'male' ? male.heygenId : female.heygenId,
        engine: { type: speaker === 'male' ? male.engine : female.engine },
        ...source,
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

function scriptScenes(script: unknown) {
  if (typeof script !== 'string' || script.length > maxVideoScriptLength) {
    throw new VideoPodcastError('Senaryo en fazla 15.000 karakter olabilir.', 400)
  }
  const turns = parseDialogTurns(script)
  if (turns.length > VIDEO_SCENE_LIMIT || turns.some((turn) => turn.text.length > SCENE_CHAR_LIMIT)) {
    throw new VideoPodcastError('En fazla 50 konuşma sırası kullanın. Her sıra en fazla 2.200 karakter olabilir.', 400)
  }
  return turns.map(({ speaker, text }) => ({
    speaker,
    source: {
      script: text,
      voice_id: TURKISH_VOICES[speaker],
      voice_settings: { engine_settings: { engine_type: 'heygen_voice', model: 'heygen-voice-1' } },
    },
  }))
}

function originalAudioScenes(audioScenes: unknown, owner: string) {
  if (!Array.isArray(audioScenes) || audioScenes.length < 2 || audioScenes.length > VIDEO_SCENE_LIMIT) {
    throw new VideoPodcastError('Video için 2–50 konuşma sahnesi gerekiyor.', 400)
  }
  let duration = 0
  const scenes = audioScenes.map((scene: unknown) => {
    const { speaker, token } = (scene ?? {}) as { speaker?: VideoSpeaker; token?: unknown }
    if (speaker !== 'male' && speaker !== 'female') {
      throw new VideoPodcastError('Geçersiz konuşmacı.', 400)
    }
    const asset = readAudioAsset(token, owner)
    if (!asset) {
      throw new VideoPodcastError('Ses parçası geçersiz veya süresi dolmuş. Kaydı yeniden gönderin.', 400)
    }
    duration += asset.seconds
    return { speaker, source: { audio_asset_id: asset.assetId } }
  })
  if (duration > MAX_VIDEO_AUDIO_SECONDS) {
    throw new VideoPodcastError('Video için ses kaydı en fazla 45 dakika olabilir.', 400)
  }
  return scenes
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
