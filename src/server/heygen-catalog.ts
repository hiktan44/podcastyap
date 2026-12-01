import { createHmac, timingSafeEqual } from 'node:crypto'
import { avatarGroups, HEYGEN_ENGINES, videoAvatars, type AvatarGroup, type AvatarLook, type AvatarPage, type HeyGenEngine, type VideoSpeaker } from '@/lib/video-avatars'

const ENDPOINT = 'https://api.heygen.com/v3/avatars'
const SIGNATURE_NAMESPACE = 'podcastyap-heygen-avatar-v1.'
const CHOICE_TTL_SECONDS = 7 * 24 * 60 * 60
export const avatarIdPattern = /^[a-zA-Z0-9_-]{1,160}$/

interface ProviderAvatar {
  id?: string
  name?: string
  gender?: string
  preview_image_url?: string
  avatar_type?: string
  supported_api_engines?: string[]
  status?: string
}

interface SelectedAvatar {
  heygenId: string
  engine: HeyGenEngine
}

function signingKey() {
  const key = process.env.SESSION_SECRET
  return key && key.length >= 32 ? key : null
}

function signature(payload: string, key: string) {
  return createHmac('sha256', key).update(SIGNATURE_NAMESPACE + payload).digest()
}

function encodeChoice(avatar: SelectedAvatar, speaker: VideoSpeaker, key: string) {
  const expiresAt = Math.floor(Date.now() / 1000) + CHOICE_TTL_SECONDS
  const payload = Buffer.from(JSON.stringify({ ...avatar, speaker, expiresAt })).toString('base64url')
  return payload + '.' + signature(payload, key).toString('base64url')
}

export function resolveAvatarChoice(value: unknown, speaker: VideoSpeaker): SelectedAvatar | null {
  if (typeof value !== 'string' || value.length > 800) return null
  const local = videoAvatars.find((avatar) => avatar.id === value && avatar.speaker === speaker)
  if (local) return local

  const key = signingKey()
  const [payload, mac, extra] = value.split('.')
  if (!key || !payload || !mac || extra !== undefined) return null
  const expected = signature(payload, key)
  const received = Buffer.from(mac, 'base64url')
  if (received.length !== expected.length || !timingSafeEqual(received, expected)) return null

  try {
    const choice = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'))
    if (choice.speaker !== speaker || typeof choice.expiresAt !== 'number' ||
        choice.expiresAt <= Date.now() / 1000 || typeof choice.heygenId !== 'string' ||
        !avatarIdPattern.test(choice.heygenId) || !HEYGEN_ENGINES.includes(choice.engine)) return null
    return { heygenId: choice.heygenId, engine: choice.engine }
  } catch {
    return null
  }
}

function normalizeSpeaker(gender?: string): VideoSpeaker | null {
  switch (gender?.toLowerCase()) {
    case 'female':
    case 'woman':
      return 'female'
    case 'male':
    case 'man':
      return 'male'
    default:
      return null
  }
}

function preview(url?: string) {
  if (!url) return null
  try {
    const parsed = new URL(url)
    if (parsed.protocol === 'https:' && /(^|\.)(heygen\.ai|heygen\.com)$/.test(parsed.hostname)) return parsed.href
  } catch {
    return null
  }
  return null
}

async function fetchPublicAvatars(path: string, cursor: string | null, key: string, groupId?: string) {
  const params = new URLSearchParams({ ownership: 'public', limit: '50' })
  if (cursor) params.set('token', cursor)
  if (groupId) params.set('group_id', groupId)
  const result = await fetch(ENDPOINT + path + '?' + params, {
    headers: { 'x-api-key': key },
    signal: AbortSignal.timeout(9000),
    redirect: 'error',
    next: { revalidate: 600 },
  })
  if (!result.ok) throw new Error('HeyGen avatar catalog returned ' + result.status)
  const data = await result.json() as { data?: ProviderAvatar[]; items?: ProviderAvatar[]; next_token?: string }
  const items = data.data ?? data.items
  if (!Array.isArray(items)) throw new Error('HeyGen avatar catalog returned an invalid response')
  return { items, nextCursor: typeof data.next_token === 'string' && data.next_token !== cursor ? data.next_token : null }
}

export async function listAvatarGroups(cursor: string | null): Promise<AvatarPage<AvatarGroup>> {
  const key = process.env.HEYGEN_API_KEY?.trim()
  if (!key || !signingKey()) return { items: [], nextCursor: null, available: false }
  const page = await fetchPublicAvatars('', cursor, key)
  const groups = page.items.flatMap((avatar): AvatarGroup[] => {
    if (!avatar.id || !avatarIdPattern.test(avatar.id) || !avatar.name) return []
    const local = avatarGroups.find((group) => group.id === avatar.id)
    if (local) return [local]
    return [{ id: avatar.id, name: avatar.name, speaker: normalizeSpeaker(avatar.gender), image: preview(avatar.preview_image_url) }]
  })
  return { items: groups, nextCursor: page.nextCursor, available: true }
}

export async function listAvatarLooks(groupId: string, speaker: VideoSpeaker, cursor: string | null): Promise<AvatarPage<AvatarLook>> {
  const apiKey = process.env.HEYGEN_API_KEY?.trim()
  const key = signingKey()
  if (!apiKey || !key) return { items: [], nextCursor: null, available: false }
  const page = await fetchPublicAvatars('/looks', cursor, apiKey, groupId)
  const looks = page.items.flatMap((avatar): AvatarLook[] => {
    if (!avatar.id || !avatarIdPattern.test(avatar.id) || ['failed', 'processing'].includes(avatar.status ?? '')) return []
    const supported = avatar.supported_api_engines
    const engine = supported?.length
      ? HEYGEN_ENGINES.find((model) => supported.includes(model))
      : avatar.avatar_type === 'studio_avatar' ? 'avatar_iii' : 'avatar_iv'
    if (!engine) return []

    const local = videoAvatars.find((look) => look.groupId === groupId && look.heygenId === avatar.id)
    const groupName = avatarGroups.find((group) => group.id === groupId)?.name
    let name = avatar.name?.trim()
    if (groupName === 'Elif' || groupName === 'Murat') {
      name = name?.replace(/^(Tess|Sawyer)\b/i, groupName)
    }
    return [{
      id: avatar.id,
      name: local?.look ?? name ?? 'Poz',
      image: local ? `/video-avatars/${local.id}.webp` : preview(avatar.preview_image_url),
      value: encodeChoice({ heygenId: avatar.id, engine }, speaker, key),
    }]
  })
  return { items: looks, nextCursor: page.nextCursor, available: true }
}
