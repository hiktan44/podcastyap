import { NextRequest } from 'next/server'
import { json } from '@/server/guard'
import { isSemanticEnabled } from '@/server/semantic/embeddings'
import { noStore } from '@/server/semantic/http'
import { isArchiveEnabled } from '@/server/semantic/runtime'
import { getSessionUser } from '@/server/session'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/** Arayüz için açık/kapalı bayrakları. Gizli bilgi döndürmez. */
export async function GET(req: NextRequest) {
  const archive = isArchiveEnabled()
  return json({ archive, semantic: archive && isSemanticEnabled(), signedIn: Boolean(getSessionUser(req)) }, 200, noStore)
}
