// SUNUCU TARAFI: "Google ile Giriş" kimlik belirtecini (ID token) doğrular.
// Google Identity Services akışı: tarayıcı Google'dan imzalı bir ID token alır, sunucu onu
// Google'ın tokeninfo ucunda doğrular. Client secret ve yönlendirme adresi gerekmez.
// GOOGLE_CLIENT_ID gizli değildir; belirtecin bu uygulama için verildiğini (aud) doğrulamakta kullanılır.

import type { SessionUser } from './session';

if (typeof window !== 'undefined') {
  throw new Error('src/server/google-auth.ts yalnız sunucuda çalışır; istemci kodundan import etmeyin.');
}

const TOKENINFO_URL = 'https://oauth2.googleapis.com/tokeninfo';
const VALID_ISSUERS = new Set(['accounts.google.com', 'https://accounts.google.com']);
const TIMEOUT_MS = 10_000;

export class GoogleAuthError extends Error {}

interface TokenInfo {
  aud?: string;
  iss?: string;
  sub?: string;
  email?: string;
  email_verified?: string | boolean;
  exp?: string | number;
  name?: string;
  given_name?: string;
  picture?: string;
}

export function googleClientId(): string | null {
  return process.env.GOOGLE_CLIENT_ID || null;
}

/** Google ID token'ını doğrular ve oturuma yazılacak kullanıcıyı döner. */
export async function verifyGoogleCredential(credential: string, now = Date.now()): Promise<SessionUser> {
  const clientId = googleClientId();
  if (!clientId) {
    throw new GoogleAuthError('GOOGLE_CLIENT_ID tanımlı değil');
  }

  let response: Response;
  try {
    response = await fetch(`${TOKENINFO_URL}?id_token=${encodeURIComponent(credential)}`, {
      signal: AbortSignal.timeout(TIMEOUT_MS),
      cache: 'no-store',
    });
  } catch {
    throw new GoogleAuthError('Google doğrulama servisine ulaşılamadı');
  }
  if (!response.ok) {
    throw new GoogleAuthError(`Google belirteci geçersiz (${response.status})`);
  }

  const info = (await response.json()) as TokenInfo;
  if (info.aud !== clientId) {
    throw new GoogleAuthError('Belirteç bu uygulama için verilmemiş (aud)');
  }
  if (!info.iss || !VALID_ISSUERS.has(info.iss)) {
    throw new GoogleAuthError('Belirteci Google vermemiş (iss)');
  }
  if (Number(info.exp) * 1000 <= now) {
    throw new GoogleAuthError('Belirtecin süresi dolmuş');
  }
  if (info.email_verified !== true && info.email_verified !== 'true') {
    throw new GoogleAuthError('E-posta adresi doğrulanmamış');
  }
  if (!info.sub || !info.email) {
    throw new GoogleAuthError('Belirteçte kullanıcı bilgisi yok');
  }

  return {
    id: info.sub,
    email: info.email.toLowerCase(),
    name: info.name || info.given_name || info.email,
    picture: info.picture || null,
  };
}
