export type VideoSpeaker = 'female' | 'male'

export interface VideoAvatar {
  id: string
  name: string
  look: string
  speaker: VideoSpeaker
  heygenId: string
}

export const videoAvatars: VideoAvatar[] = [
  { id: 'tess', name: 'Tess', look: 'Ahşap stüdyo', speaker: 'female', heygenId: '4ed7cffdffe444d8a2a57bebd89e4a33' },
  { id: 'tess-yakin', name: 'Tess', look: 'Yakın plan', speaker: 'female', heygenId: '4444c35c3fd8458996325d963c09a79b' },
  { id: 'tess-konuk', name: 'Tess', look: 'Gün ışığı', speaker: 'female', heygenId: '0461392a566d463b9b6aa9e3dedd8631' },
  { id: 'derya', name: 'Derya', look: 'Masa başı', speaker: 'female', heygenId: 'Derya_standing_office_front' },
  { id: 'sawyer', name: 'Sawyer', look: 'Tuğla stüdyo', speaker: 'male', heygenId: 'f50a18545846403aa6ee9cda8f773f9d' },
  { id: 'sawyer-kitaplik', name: 'Sawyer', look: 'Kitaplık', speaker: 'male', heygenId: '19f62ec4e7904ecd918c5a9568265d6f' },
  { id: 'sawyer-studyo', name: 'Sawyer', look: 'Kayıt odası', speaker: 'male', heygenId: '207868747d6a4334861c1e5b6b9d396e' },
  { id: 'emre', name: 'Emre', look: 'Kitaplık masası', speaker: 'male', heygenId: '2200320be6d146a397b4dfde64242ae9' },
]

export const maxVideoScriptLength = 15000

export type VideoJobStatus = 'submitting' | 'processing' | 'completed' | 'failed'

export interface VideoJob {
  id: string
  title: string
  status: VideoJobStatus
  videoUrl?: string
}
