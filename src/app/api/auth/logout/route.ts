import { NextRequest, NextResponse } from 'next/server';
import { isSameOrigin, json } from '@/server/guard';
import { clearSessionCookie } from '@/server/session';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export function POST(req: NextRequest) {
  if (!isSameOrigin(req)) {
    return json({ error: 'İzin verilmeyen kaynak.' }, 403);
  }
  const res = NextResponse.json({ ok: true });
  clearSessionCookie(res);
  return res;
}
