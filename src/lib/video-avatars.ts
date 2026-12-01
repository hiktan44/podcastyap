import catalogSnapshot from '@/data/heygen-public-avatars.json'

export type VideoSpeaker = 'female' | 'male'

export interface VideoAvatar {
  id: string
  groupId: string
  name: string
  look: string
  speaker: VideoSpeaker
  heygenId: string
  engine: HeyGenEngine
}

export const HEYGEN_ENGINES = [
  'heygen-avatar-6-turbo', 'avatar_iv', 'avatar_iii', 'avatar_v', 'heygen-avatar-6',
] as const
export type HeyGenEngine = typeof HEYGEN_ENGINES[number]

export const videoAvatars: VideoAvatar[] = [
  { id: 'tess', groupId: 'a29198fea20c48f3ab399bf736d2f7b3', name: 'Elif', look: 'Ahşap stüdyo', speaker: 'female', heygenId: '4ed7cffdffe444d8a2a57bebd89e4a33', engine: 'heygen-avatar-6-turbo' },
  { id: 'tess-yakin', groupId: 'a29198fea20c48f3ab399bf736d2f7b3', name: 'Elif', look: 'Yakın plan', speaker: 'female', heygenId: '4444c35c3fd8458996325d963c09a79b', engine: 'heygen-avatar-6-turbo' },
  { id: 'tess-konuk', groupId: 'a29198fea20c48f3ab399bf736d2f7b3', name: 'Elif', look: 'Gün ışığı', speaker: 'female', heygenId: '0461392a566d463b9b6aa9e3dedd8631', engine: 'heygen-avatar-6-turbo' },
  { id: 'derya', groupId: '1726603925', name: 'Derya', look: 'Masa başı', speaker: 'female', heygenId: 'Derya_standing_office_front', engine: 'heygen-avatar-6-turbo' },
  { id: 'sawyer', groupId: '05f88a5681a14c868d26c4acebc72423', name: 'Murat', look: 'Tuğla stüdyo', speaker: 'male', heygenId: 'f50a18545846403aa6ee9cda8f773f9d', engine: 'heygen-avatar-6-turbo' },
  { id: 'sawyer-kitaplik', groupId: '05f88a5681a14c868d26c4acebc72423', name: 'Murat', look: 'Kitaplık', speaker: 'male', heygenId: '19f62ec4e7904ecd918c5a9568265d6f', engine: 'heygen-avatar-6-turbo' },
  { id: 'sawyer-studyo', groupId: '05f88a5681a14c868d26c4acebc72423', name: 'Murat', look: 'Kayıt odası', speaker: 'male', heygenId: '207868747d6a4334861c1e5b6b9d396e', engine: 'heygen-avatar-6-turbo' },
  { id: 'emre', groupId: '082cf36beb564aad8166b4f79f16fe40', name: 'Emre', look: 'Kitaplık masası', speaker: 'male', heygenId: '2200320be6d146a397b4dfde64242ae9', engine: 'heygen-avatar-6-turbo' },
  ...catalogSnapshot.map((avatar): VideoAvatar => ({
    ...avatar,
    speaker: avatar.speaker === 'female' ? 'female' : 'male',
    engine: avatar.avatarType === 'studio_avatar' ? 'avatar_iii' : 'avatar_iv',
  })),
]

export interface AvatarGroup {
  id: string
  name: string
  speaker: VideoSpeaker | null
  image: string | null
}

export interface AvatarLook {
  id: string
  value: string
  name: string
  image: string | null
}

export interface AvatarPage<T> {
  items: T[]
  nextCursor: string | null
  available: boolean
}

export const avatarGroups = Array.from(new Map(
  [...videoAvatars].reverse().map((avatar): [string, AvatarGroup] => [avatar.groupId, {
    id: avatar.groupId,
    name: avatar.name,
    speaker: avatar.speaker,
    image: `/video-avatars/${avatar.id}.webp`,
  }]),
).values()).reverse()

export function localAvatarLooks(groupId: string): AvatarLook[] {
  return videoAvatars.filter((avatar) => avatar.groupId === groupId).map((avatar) => ({
    id: avatar.heygenId,
    value: avatar.id,
    name: avatar.look,
    image: `/video-avatars/${avatar.id}.webp`,
  }))
}

export const maxVideoScriptLength = 15000

export type VideoJobStatus = 'submitting' | 'processing' | 'completed' | 'failed'

export interface VideoJob {
  id: string
  title: string
  status: VideoJobStatus
  videoUrl?: string
}
