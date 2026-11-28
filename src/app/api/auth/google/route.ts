import { NextRequest, NextResponse } from 'next/server';
import { clientIp, isSameOrigin, json, rateLimitedResponse, readJsonBody, takeAll } from '@/server/guard';
import { GoogleAuthError, verifyGoogleCredential } from '@/server/google-auth';
import { lookupLimiter } from '@/server/rate-limits';
import { upsertGoogleUser } from '@/server/accounts';
import { isDatabaseConfigured } from '@/server/db';
import { isGoogleLoginEnabled, setSessionCookie } from '@/server/session';

// "Google ile Giriş": tarayıcının Google'dan aldığı ID token'ı doğrular, imzalı oturum çerezi kurar.

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  if (!isSameOrigin(req)) {
    return json({ error: 'İzin verilmeyen kaynak.' }, 403);
  }
  if (!isGoogleLoginEnabled()) {
    return json({ error: 'Giriş şu an kapalı.' }, 503);
  }
  if (!takeAll(clientIp(req), [[lookupLimiter, 1]])) {
    return rateLimitedResponse(300);
  }

  const read = await readJsonBody(req, 8 * 1024);
  if (!read.ok) {
    return read.response;
  }
  const credential = (read.body as { credential?: unknown } | null)?.credential;
  if (typeof credential !== 'string' || credential.length < 20 || credential.length > 4096) {
    return json({ error: 'Geçersiz giriş isteği.' }, 400);
  }

  try {
    const googleUser = await verifyGoogleCredential(credential);
    // Veritabanı varsa kullanıcı kaydedilir (aynı e-postalı şifreli hesaba bağlanır); yoksa oturum çerezde kalır.
    const user = isDatabaseConfigured() ? await upsertGoogleUser(googleUser) : googleUser;
    const res = NextResponse.json({ user });
    setSessionCookie(res, user);
    res.headers.set('Cache-Control', 'no-store');
    return res;
  } catch (error) {
    if (error instanceof GoogleAuthError) {
      console.warn(`[api/auth/google] reddedildi: ${error.message}`);
      return json({ error: 'Google ile giriş doğrulanamadı. Lütfen tekrar deneyin.' }, 401);
    }
    console.error('[api/auth/google] hata:', error);
    return json({ error: 'Giriş şu an yapılamadı.' }, 502);
  }
}
