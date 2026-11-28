// SUNUCU TARAFI: İmzalı oturum çerezi (veritabanı gerektirmez).
// Çerez değeri = base64url(JSON yük) + "." + HMAC-SHA256 imzası. İmza anahtarı SESSION_SECRET'tır
// (en az 32 karakter, yalnız sunucuda). Çerez httpOnly olduğu için tarayıcı kodu okuyamaz.

import { createHmac, timingSafeEqual } from 'node:crypto';
import type { NextRequest, NextResponse } from 'next/server';

if (typeof window !== 'undefined') {
  throw new Error('src/server/session.ts yalnız sunucuda çalışır; istemci kodundan import etmeyin.');
}

export const SESSION_COOKIE = 'py_oturum';
const SESSION_TTL_SECONDS = 7 * 24 * 60 * 60;

export interface SessionUser {
  /** Google hesabının kalıcı kimliği (sub). */
  id: string;
  email: string;
  name: string;
  picture: string | null;
}

interface SessionPayload extends SessionUser {
  exp: number;
}

function secret(): string | null {
  const value = process.env.SESSION_SECRET;
  return value && value.length >= 32 ? value : null;
}

/** Giriş sistemi kurulu mu: oturum anahtarı ve en az bir giriş yolu (Google ya da e-posta/şifre için veritabanı). */
export function isAuthConfigured(): boolean {
  return secret() !== null && (Boolean(process.env.GOOGLE_CLIENT_ID) || Boolean(process.env.DATABASE_URL));
}

export function isSessionConfigured(): boolean {
  return secret() !== null;
}

export function isGoogleLoginEnabled(): boolean {
  return secret() !== null && Boolean(process.env.GOOGLE_CLIENT_ID);
}

function sign(data: string, key: string): string {
  return createHmac('sha256', key).update(data).digest('base64url');
}

export function encodeSession(user: SessionUser, now = Date.now()): string {
  const key = secret();
  if (!key) {
    throw new Error('SESSION_SECRET tanımlı değil ya da 32 karakterden kısa');
  }
  const payload: SessionPayload = { ...user, exp: Math.floor(now / 1000) + SESSION_TTL_SECONDS };
  const data = Buffer.from(JSON.stringify(payload)).toString('base64url');
  return `${data}.${sign(data, key)}`;
}

export function decodeSession(value: string | undefined, now = Date.now()): SessionUser | null {
  const key = secret();
  if (!key || !value) return null;

  const [data, signature, extra] = value.split('.');
  if (!data || !signature || extra !== undefined) return null;

  const expected = Buffer.from(sign(data, key));
  const given = Buffer.from(signature);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null;

  try {
    const payload = JSON.parse(Buffer.from(data, 'base64url').toString('utf8')) as Partial<SessionPayload>;
    if (typeof payload.exp !== 'number' || payload.exp * 1000 <= now) return null;
    if (typeof payload.id !== 'string' || typeof payload.email !== 'string') return null;
    return {
      id: payload.id,
      email: payload.email,
      name: typeof payload.name === 'string' ? payload.name : payload.email,
      picture: typeof payload.picture === 'string' ? payload.picture : null,
    };
  } catch {
    return null;
  }
}

export function getSessionUser(req: NextRequest): SessionUser | null {
  return decodeSession(req.cookies.get(SESSION_COOKIE)?.value);
}

function cookieOptions(maxAge: number) {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax' as const,
    path: '/',
    maxAge,
  };
}

export function setSessionCookie(res: NextResponse, user: SessionUser): void {
  res.cookies.set(SESSION_COOKIE, encodeSession(user), cookieOptions(SESSION_TTL_SECONDS));
}

export function clearSessionCookie(res: NextResponse): void {
  res.cookies.set(SESSION_COOKIE, '', cookieOptions(0));
}
