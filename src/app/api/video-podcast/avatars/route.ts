import { NextRequest } from 'next/server'
import { avatarIdPattern, listAvatarGroups, listAvatarLooks } from '@/server/heygen-catalog'
import { clientIp, json, RateLimiter, rateLimitedResponse, takeAll } from '@/server/guard'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const catalogLimit = new RateLimiter(45, 900, 60_000)
const headers = { 'Cache-Control': 'private, no-store' }

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl
  const group = searchParams.get('group')
  const role = searchParams.get('role')
  const cursor = searchParams.get('cursor')
  if ((cursor && cursor.length > 1024) ||
      (group !== null && (!avatarIdPattern.test(group) || (role !== 'male' && role !== 'female')))) {
    return json({ error: 'Avatar kataloğu isteği geçersiz.' }, 400, headers)
  }
  if (!takeAll(clientIp(request), [[catalogLimit, 1]])) return rateLimitedResponse(30)

  try {
    const page = group && (role === 'male' || role === 'female')
      ? await listAvatarLooks(group, role, cursor)
      : await listAvatarGroups(cursor)
    return json(page, 200, headers)
  } catch {
    return json({ error: 'HeyGen kataloğu şu anda yüklenemedi.' }, 502, headers)
  }
}
