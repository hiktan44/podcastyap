// SUNUCU TARAFI: E-posta/şifre uçlarının ortak kabuğu: aynı köken, hız sınırı, gövde okuma, hata eşleme,
// başarılı girişte oturum çerezi.

import { NextRequest, NextResponse } from 'next/server';
import { AccountError } from './accounts';
import { isDatabaseConfigured } from './db';
import { clientIp, isSameOrigin, json, rateLimitedResponse, readJsonBody, takeAll } from './guard';
import { isMailConfigured } from './mailer';
import { authLimiter } from './rate-limits';
import { isSessionConfigured, setSessionCookie, type SessionUser } from './session';

if (typeof window !== 'undefined') {
  throw new Error('src/server/auth-route.ts yalnız sunucuda çalışır; istemci kodundan import etmeyin.');
}

type Result = { user: SessionUser } | { message: string };

export interface AuthRouteOptions {
  label: string;
  /** E-posta gönderen akışlar (kayıt, doğrulama, sıfırlama) Postaist ister. */
  needsMail?: boolean;
}

const STATUS: Record<AccountError['code'], number> = {
  invalid_input: 400,
  invalid_credentials: 401,
  email_not_verified: 403,
  invalid_token: 400,
};

export function authRoute(options: AuthRouteOptions, handler: (body: Record<string, unknown>) => Promise<Result>) {
  return async function POST(req: NextRequest) {
    if (!isSameOrigin(req)) {
      return json({ error: 'İzin verilmeyen kaynak.' }, 403);
    }
    if (!isSessionConfigured() || !isDatabaseConfigured() || (options.needsMail && !isMailConfigured())) {
      return json({ error: 'E-posta ile giriş şu an kapalı. Google ile devam edebilirsin.' }, 503);
    }
    if (!takeAll(clientIp(req), [[authLimiter, 1]])) {
      return rateLimitedResponse(900);
    }
    const read = await readJsonBody(req, 4 * 1024);
    if (!read.ok) {
      return read.response;
    }
    const body = read.body && typeof read.body === 'object' ? (read.body as Record<string, unknown>) : {};

    try {
      const result = await handler(body);
      if ('user' in result) {
        const res = NextResponse.json({ user: result.user });
        setSessionCookie(res, result.user);
        res.headers.set('Cache-Control', 'no-store');
        return res;
      }
      return json({ message: result.message });
    } catch (error) {
      if (error instanceof AccountError) {
        return json({ error: error.message, code: error.code }, STATUS[error.code]);
      }
      console.error(`[api/auth/${options.label}] hata:`, error);
      return json({ error: 'İşlem şu an yapılamadı. Lütfen biraz sonra tekrar dene.' }, 502);
    }
  };
}
