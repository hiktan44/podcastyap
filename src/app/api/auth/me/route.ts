import { NextRequest } from 'next/server';
import { json } from '@/server/guard';
import { getSessionUser, isAuthConfigured } from '@/server/session';

// Oturumdaki kullanıcı (yoksa null). Giriş kapalıysa authRequired=false döner.

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export function GET(req: NextRequest) {
  return json({ authRequired: isAuthConfigured(), user: getSessionUser(req) }, 200, { 'Cache-Control': 'no-store' });
}
