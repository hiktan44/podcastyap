// SUNUCU TARAFI: Bölüm arşivi uçlarının ortak kapısı (özellik açık mı, kullanıcı giriş yapmış mı).

import type { NextRequest, NextResponse } from 'next/server'
import { json } from '@/server/guard'
import { getSessionUser, type SessionUser } from '@/server/session'
import { isArchiveEnabled } from '@/server/semantic/runtime'

export const noStore = { 'Cache-Control': 'private, no-store' }

export function archiveGate(req: NextRequest): { user: SessionUser } | { response: NextResponse } {
  if (!isArchiveEnabled()) return { response: json({ error: 'Bölüm arşivi henüz etkin değil.' }, 503, noStore) }
  const user = getSessionUser(req)
  if (!user) return { response: json({ error: 'Bölümlerini görmek için giriş yap.' }, 401, noStore) }
  return { user }
}
