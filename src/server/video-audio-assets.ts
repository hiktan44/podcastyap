import { createHmac, timingSafeEqual } from 'node:crypto'
import { MAX_VIDEO_AUDIO_SECONDS } from '@/lib/podcast-video-audio'
import { fetchWithTimeout } from '@/server/guard'

const ASSET_ENDPOINT = 'https://api.heygen.com/v3/assets'
const ASSET_ID = /^[A-Za-z0-9_-]{1,160}$/
const MAX_TOKEN_LIFE_SECONDS = 48 * 60 * 60

function signature(payload: string, secret: string) {
  return createHmac('sha256', secret).update('podcastyap-video-audio-v1.' + payload).digest()
}

export async function uploadVideoAudio(key: string, wav: Uint8Array) {
  const form = new FormData()
  form.set('file', new Blob([wav as BlobPart], { type: 'audio/wav' }), 'podcast-sahnesi.wav')
  const response = await fetchWithTimeout(ASSET_ENDPOINT, {
    method: 'POST', headers: { 'x-api-key': key }, body: form, redirect: 'error', cache: 'no-store',
  }, 35000)
  if (response.status === 429) {
    const retryAfter = response.headers.get('Retry-After')
    const seconds = retryAfter && /^\d+$/.test(retryAfter)
      ? Number(retryAfter)
      : Math.ceil((Date.parse(retryAfter ?? '') - Date.now()) / 1000)
    console.warn('[video-audio] HeyGen upload rate limit', Number.isFinite(seconds) ? seconds : 'no retry header')
    return { retryAfter: Number.isFinite(seconds) ? Math.max(1, seconds) : 60 } as const
  }
  const result = await response.json().catch(() => ({}))
  const id = result.data?.asset_id ?? result.asset_id
  if (!response.ok || typeof id !== 'string' || !ASSET_ID.test(id)) {
    console.warn('[video-audio] HeyGen upload status', response.status)
    throw new Error('HeyGen ses parçasını kabul etmedi.')
  }
  return { id } as const
}

export function issueAudioAsset(owner: string, assetId: string, seconds: number) {
  const secret = process.env.SESSION_SECRET
  if (!secret) throw new Error('Oturum anahtarı tanımlı değil.')
  const exp = Math.floor(Date.now() / 1000) + MAX_TOKEN_LIFE_SECONDS
  const payload = Buffer.from(JSON.stringify({ owner, assetId, seconds, exp })).toString('base64url')
  return payload + '.' + signature(payload, secret).toString('base64url')
}

export function readAudioAsset(token: unknown, owner: string): { assetId: string; seconds: number } | null {
  const secret = process.env.SESSION_SECRET
  if (!secret || typeof token !== 'string' || token.length > 1024) return null
  const [payload, mac, extra] = token.split('.')
  if (!payload || !mac || extra !== undefined) return null
  const given = Buffer.from(mac, 'base64url')
  const expected = signature(payload, secret)
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return null
  try {
    const asset = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'))
    if (asset.owner !== owner || typeof asset.exp !== 'number' || asset.exp <= Date.now() / 1000 ||
        typeof asset.assetId !== 'string' || !ASSET_ID.test(asset.assetId) ||
        typeof asset.seconds !== 'number' || !Number.isFinite(asset.seconds) ||
        asset.seconds <= 0 || asset.seconds > MAX_VIDEO_AUDIO_SECONDS) return null
    return { assetId: asset.assetId, seconds: asset.seconds }
  } catch {
    return null
  }
}
