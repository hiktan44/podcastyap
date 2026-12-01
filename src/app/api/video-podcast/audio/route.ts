import { NextRequest } from 'next/server'
import { MAX_AUDIO_SCENE_BYTES } from '@/lib/podcast-video-audio'
import { parseWav } from '@/lib/wav'
import { isVideoDatabaseConfigured } from '@/server/db'
import { clientIp, HOUR_MS, isSameOrigin, json, RateLimiter, rateLimitedResponse, readBytesBody, takeAll } from '@/server/guard'
import { getSessionUser, isAuthConfigured } from '@/server/session'
import { issueAudioAsset, uploadVideoAudio } from '@/server/video-audio-assets'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const uploads = new RateLimiter(110, 900, HOUR_MS)
const headers = { 'Cache-Control': 'private, no-store' }
const invalid = () => json({ error: 'Geçerli bir PCM WAV ses parçası gerekiyor.' }, 422, headers)

export async function POST(request: NextRequest) {
  if (!isSameOrigin(request)) return json({ error: 'İzin verilmeyen kaynak.' }, 403, headers)
  const user = getSessionUser(request)
  if (!user) return json({ error: 'Video hazırlamak için giriş yapın.' }, 401, headers)
  const key = process.env.HEYGEN_API_KEY?.trim()
  if (!key || !isVideoDatabaseConfigured() || !isAuthConfigured()) {
    return json({ error: 'Video üretimi şu anda kullanıma kapalı.' }, 503, headers)
  }
  if (request.headers.get('Content-Type') !== 'audio/wav') return invalid()
  if (!takeAll(clientIp(request), [[uploads, 1]])) return rateLimitedResponse(600)

  const read = await readBytesBody(request, MAX_AUDIO_SCENE_BYTES)
  if (!read.ok) return read.response

  let seconds: number
  try {
    const { format, data } = parseWav(read.bytes)
    const blockSize = format.channels * format.bitsPerSample / 8
    if (format.bitsPerSample !== 16 || format.channels !== 1 || format.sampleRate < 8000 ||
        format.sampleRate > 48000 || data.length % blockSize || !data.length) return invalid()
    seconds = data.length / (blockSize * format.sampleRate)
  } catch {
    return invalid()
  }

  try {
    const result = await uploadVideoAudio(key, read.bytes)
    if (result.retryAfter !== undefined) {
      return json({ error: 'HeyGen ses yükleme sınırına ulaşıldı.' }, 429,
        { ...headers, 'Retry-After': String(result.retryAfter) })
    }
    return json({ token: issueAudioAsset(user.id, result.id, seconds) }, 201, headers)
  } catch {
    return json({ error: 'Ses parçası HeyGen’e gönderilemedi. Yeniden deneyebilirsin.' }, 502, headers)
  }
}
