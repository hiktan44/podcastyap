'use client'

import Image from 'next/image'
import { Check, ChevronDown, UserRound } from 'lucide-react'
import { useCallback, useEffect, useRef, useState, type Dispatch, type SetStateAction } from 'react'
import { avatarGroups, localAvatarLooks, type AvatarGroup, type AvatarLook, type AvatarPage, type VideoSpeaker } from '@/lib/video-avatars'

export interface AvatarSelection {
  groupId: string
  value: string
  lookId?: string
}

type SelectAvatar = Dispatch<SetStateAction<AvatarSelection>>

function mergeById<T extends { id: string }>(current: T[], next: T[]) {
  const items = new Map(current.map((item) => [item.id, item]))
  next.forEach((item) => items.set(item.id, item))
  return Array.from(items.values())
}

async function fetchCatalog<T>(params: URLSearchParams, signal?: AbortSignal): Promise<AvatarPage<T>> {
  const response = await fetch('/api/video-podcast/avatars?' + params, { signal })
  if (!response.ok) throw new Error('HeyGen kataloğu yüklenemedi.')
  return response.json()
}

function AvatarThumbnail({ image, className }: { image: string | null; className: string }) {
  const [failedImage, setFailedImage] = useState<string | null>(null)
  return image && image !== failedImage ? (
    <Image src={image} width={112} height={64} alt="" loading="lazy" unoptimized
      referrerPolicy="no-referrer" onError={() => setFailedImage(image)} className={className} />
  ) : (
    <span aria-hidden="true" className={className + ' grid place-items-center bg-secondary text-gray-400'}>
      <UserRound size={18} />
    </span>
  )
}

function AvatarPicker({ speaker, selection, select, groups, moreGroups, groupStatus, live }: {
  speaker: VideoSpeaker
  selection: AvatarSelection
  select: SelectAvatar
  groups: AvatarGroup[]
  moreGroups: () => void
  groupStatus: 'ready' | 'loading' | 'more' | 'error'
  live: boolean
}) {
  const [filter, setFilter] = useState('')
  const [remote, setRemote] = useState<{ groupId: string; looks: AvatarLook[]; cursor: string | null } | null>(null)
  const [lookState, setLookState] = useState<'idle' | 'loading' | 'error'>('idle')
  const [retry, setRetry] = useState(0)
  const paginatedRequest = useRef<AbortController | null>(null)
  const groupId = selection.groupId
  const selectedGroup = groups.find((group) => group.id === groupId)
  const remoteLooks = remote?.groupId === groupId ? remote : null
  const looks = mergeById(localAvatarLooks(groupId), remoteLooks?.looks ?? [])
  const visibleGroups = groups.filter((group) =>
    (group.speaker === speaker || group.speaker === null) &&
    group.name.toLocaleLowerCase('tr').includes(filter.trim().toLocaleLowerCase('tr')),
  )

  useEffect(() => {
    if (!live || !groupId) return
    const controller = new AbortController()
    setLookState('loading')
    const params = new URLSearchParams({ group: groupId, role: speaker })
    fetchCatalog<AvatarLook>(params, controller.signal).then((page) => {
      if (controller.signal.aborted) return
      setRemote({ groupId, looks: page.items, cursor: page.nextCursor })
      setLookState('idle')
      if (page.items[0]) {
        select((current) => current.groupId === groupId && !current.value
          ? { groupId, value: page.items[0].value, lookId: page.items[0].id }
          : current)
      }
    }).catch(() => {
      if (!controller.signal.aborted) setLookState('error')
    })
    return () => {
      controller.abort()
      paginatedRequest.current?.abort()
    }
  }, [groupId, live, retry, select, speaker])

  async function moreLooks() {
    if (!remoteLooks?.cursor || lookState === 'loading') return
    const params = new URLSearchParams({ group: groupId, role: speaker, cursor: remoteLooks.cursor })
    const controller = new AbortController()
    paginatedRequest.current = controller
    setLookState('loading')
    try {
      const page = await fetchCatalog<AvatarLook>(params, controller.signal)
      if (controller.signal.aborted) return
      setRemote({ groupId, looks: mergeById(remoteLooks.looks, page.items), cursor: page.nextCursor })
      setLookState('idle')
    } catch {
      if (!controller.signal.aborted) setLookState('error')
    }
  }

  function chooseGroup(group: AvatarGroup) {
    if (group.id === groupId) return
    paginatedRequest.current?.abort()
    setLookState('idle')
    const firstLook = localAvatarLooks(group.id)[0]
    select({ groupId: group.id, value: firstLook?.value ?? '', lookId: firstLook?.id })
  }

  const selectedLookId = selection.lookId ?? localAvatarLooks(groupId).find((look) => look.value === selection.value)?.id

  const roleName = speaker === 'female' ? 'Kadın sunucu' : 'Erkek sunucu'
  return (
    <fieldset className="min-w-0 space-y-3 rounded-lg border border-border bg-dark/40 p-3 sm:p-4">
      <legend className="px-1 text-base font-semibold">{roleName}</legend>
      <input type="search" aria-label={roleName + ' için avatar ara'} placeholder="Avatar ara"
        value={filter} onChange={(event) => setFilter(event.target.value)}
        className="w-full rounded-md border border-border bg-dark px-2.5 py-1.5 text-sm focus:border-primary focus:outline-none" />
      <div aria-label={roleName + ' avatarları'} className="grid max-h-56 grid-cols-[repeat(auto-fill,minmax(60px,1fr))] gap-1.5 overflow-y-auto pr-1">
        {visibleGroups.map((group) => (
          <button type="button" key={group.id} onClick={() => chooseGroup(group)}
            aria-pressed={group.id === groupId} title={group.name}
            className="relative min-w-0 rounded-md border border-border bg-secondary p-1 text-center hover:border-primary focus-visible:ring-2 focus-visible:ring-primary aria-pressed:border-primary">
            <AvatarThumbnail image={group.image} className="mx-auto aspect-square w-full max-w-14 rounded object-cover" />
            <span className="mt-1 block truncate text-[11px] leading-tight">{group.name}</span>
            {group.id === groupId && <Check size={13} aria-hidden="true" className="absolute right-1 top-1 rounded-full bg-primary p-0.5 text-black" />}
          </button>
        ))}
      </div>
      {visibleGroups.length === 0 && <p className="text-xs text-gray-400">Yüklenen avatarlarda eşleşme bulunamadı.</p>}
      {groupStatus === 'loading' && <p className="text-xs text-gray-400" role="status">HeyGen avatarları yükleniyor…</p>}
      {(groupStatus === 'more' || groupStatus === 'error') && (
        <button type="button" onClick={moreGroups} className="flex items-center gap-1 text-xs font-semibold text-primary hover:underline">
          {groupStatus === 'error' ? 'HeyGen kataloğunu tekrar yükle' : 'Daha fazla avatar'} <ChevronDown size={14} aria-hidden="true" />
        </button>
      )}

      <div className="space-y-2 border-t border-border pt-3">
        <h3 className="text-sm font-semibold">{selectedGroup ? selectedGroup.name + ' · Pozlar' : 'Avatar pozları'}</h3>
        <div className="flex flex-wrap gap-1.5" aria-label={roleName + ' pozları'}>
          {looks.map((look, index) => {
            const label = look.name === selectedGroup?.name || look.name === 'Poz' ? `Poz ${index + 1}` : look.name
            return (
              <button type="button" key={look.id} title={label} aria-label={label}
                aria-pressed={selectedLookId === look.id} onClick={() => select({ groupId, value: look.value, lookId: look.id })}
                className="relative w-[70px] rounded-md border border-border bg-secondary p-0.5 hover:border-primary focus-visible:ring-2 focus-visible:ring-primary aria-pressed:border-primary">
                <AvatarThumbnail image={look.image} className="aspect-video w-full rounded object-cover" />
                <span className="block truncate px-0.5 pt-1 text-[10px] leading-tight">{label}</span>
                {selectedLookId === look.id && <Check size={13} aria-hidden="true" className="absolute right-1 top-1 rounded-full bg-primary p-0.5 text-black" />}
              </button>
            )
          })}
        </div>
        {lookState === 'loading' && <p className="text-xs text-gray-400" role="status">Pozlar yükleniyor…</p>}
        {lookState === 'idle' && looks.length === 0 && <p className="text-xs text-gray-400">Bu avatar için kullanılabilir bir poz bulunamadı.</p>}
        {lookState === 'error' && (
          <button type="button" onClick={() => setRetry((value) => value + 1)} className="text-xs font-semibold text-primary hover:underline">
            Pozları tekrar yükle
          </button>
        )}
        {remoteLooks?.cursor && lookState === 'idle' && (
          <button type="button" onClick={moreLooks} className="flex items-center gap-1 text-xs font-semibold text-primary hover:underline">
            Daha fazla poz <ChevronDown size={14} aria-hidden="true" />
          </button>
        )}
      </div>
    </fieldset>
  )
}

export default function VideoAvatarCatalog({ female, male, selectFemale, selectMale }: {
  female: AvatarSelection
  male: AvatarSelection
  selectFemale: SelectAvatar
  selectMale: SelectAvatar
}) {
  const [groups, setGroups] = useState(avatarGroups)
  const [live, setLive] = useState(false)
  const [cursor, setCursor] = useState<string | null>(null)
  const [groupStatus, setGroupStatus] = useState<'ready' | 'loading' | 'more' | 'error'>('loading')

  const loadGroups = useCallback(async (token: string | null, signal?: AbortSignal) => {
    setGroupStatus('loading')
    try {
      const params = new URLSearchParams()
      if (token) params.set('cursor', token)
      const page = await fetchCatalog<AvatarGroup>(params, signal)
      if (signal?.aborted) return
      setGroups((current) => mergeById(current, page.items))
      setLive(page.available)
      setCursor(page.nextCursor)
      setGroupStatus(page.nextCursor ? 'more' : 'ready')
    } catch {
      if (!signal?.aborted) setGroupStatus('error')
    }
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    void loadGroups(null, controller.signal)
    return () => controller.abort()
  }, [loadGroups])

  const props = { groups, live, groupStatus, moreGroups: () => void loadGroups(cursor) }
  return (
    <>
      <AvatarPicker {...props} speaker="female" selection={female} select={selectFemale} />
      <AvatarPicker {...props} speaker="male" selection={male} select={selectMale} />
    </>
  )
}
