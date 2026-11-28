// SUNUCU TARAFI: E-posta/şifre hesapları ve Google hesabı bağlama (PostgreSQL).
// Kayıt ve "şifremi unuttum" yanıtları, e-postanın kayıtlı olup olmadığını belli etmez.

import type { PoolClient } from 'pg';
import { query, transaction } from './db';
import { accountExistsMail, resetPasswordMail, sendMail, verifyEmailMail } from './mailer';
import { hashPassword, hashToken, newToken, PASSWORD_MAX, PASSWORD_MIN, verifyPassword } from './password';
import type { SessionUser } from './session';

if (typeof window !== 'undefined') {
  throw new Error('src/server/accounts.ts yalnız sunucuda çalışır; istemci kodundan import etmeyin.');
}

const VERIFY_TTL = '24 hours';
const RESET_TTL = '1 hour';
/** Aynı kullanıcıya bu süreden sık doğrulama/sıfırlama e-postası gönderilmez. */
const RESEND_COOLDOWN = '60 seconds';

type Purpose = 'verify_email' | 'reset_password';

interface UserRow {
  id: string;
  email: string;
  name: string;
  password_hash: string | null;
  google_sub: string | null;
  email_verified_at: Date | null;
}

export class AccountError extends Error {
  constructor(readonly code: 'invalid_input' | 'invalid_credentials' | 'email_not_verified' | 'invalid_token', message: string) {
    super(message);
  }
}

// --- Doğrulama ---

const EMAIL_RE = /^[^\s@<>()[\]\\,;:"]+@[^\s@<>()[\]\\,;:"]+\.[^\s@<>()[\]\\,;:"]{2,}$/;

export function normalizeEmail(value: unknown): string {
  if (typeof value !== 'string') throw new AccountError('invalid_input', 'Geçerli bir e-posta adresi gir.');
  const email = value.trim().toLowerCase();
  if (email.length > 254 || !EMAIL_RE.test(email)) throw new AccountError('invalid_input', 'Geçerli bir e-posta adresi gir.');
  return email;
}

export function validatePassword(value: unknown): string {
  if (typeof value !== 'string' || value.length < PASSWORD_MIN || value.length > PASSWORD_MAX) {
    throw new AccountError('invalid_input', `Şifre ${PASSWORD_MIN} ile ${PASSWORD_MAX} karakter arasında olmalı.`);
  }
  return value;
}

function validateName(value: unknown): string {
  const name = typeof value === 'string' ? value.trim().replace(/\s+/g, ' ') : '';
  if (name.length < 2 || name.length > 80) throw new AccountError('invalid_input', 'Adın 2 ile 80 karakter arasında olmalı.');
  return name;
}

function toSession(user: UserRow, picture: string | null = null): SessionUser {
  return { id: user.id, email: user.email, name: user.name, picture };
}

async function findByEmail(email: string): Promise<UserRow | null> {
  const rows = await query<UserRow>('SELECT * FROM users WHERE lower(email) = $1', [email]);
  return rows[0] ?? null;
}

/** Yeni tek kullanımlık belirteç üretir; aynı amaçlı eski belirteçleri geçersiz kılar. Bekleme süresindeyse null. */
async function issueToken(userId: string, purpose: Purpose, ttl: string): Promise<string | null> {
  return transaction(async (client: PoolClient) => {
    const recent = await client.query(
      `SELECT 1 FROM auth_tokens WHERE user_id = $1 AND purpose = $2 AND created_at > now() - $3::interval`,
      [userId, purpose, RESEND_COOLDOWN],
    );
    if (recent.rowCount) return null;
    await client.query('UPDATE auth_tokens SET used_at = now() WHERE user_id = $1 AND purpose = $2 AND used_at IS NULL', [userId, purpose]);
    const { token, hash } = newToken();
    await client.query(
      `INSERT INTO auth_tokens (token_hash, user_id, purpose, expires_at) VALUES ($1, $2, $3, now() + $4::interval)`,
      [hash, userId, purpose, ttl],
    );
    return token;
  });
}

/** Belirteci tüketir (tek kullanımlık); geçerliyse kullanıcıyı döner. */
async function consumeToken(client: PoolClient, token: unknown, purpose: Purpose): Promise<UserRow> {
  if (typeof token !== 'string' || token.length < 20 || token.length > 200) {
    throw new AccountError('invalid_token', 'Bağlantı geçersiz.');
  }
  const result = await client.query<UserRow>(
    `UPDATE auth_tokens t SET used_at = now()
       FROM users u
      WHERE t.token_hash = $1 AND t.purpose = $2 AND t.used_at IS NULL AND t.expires_at > now() AND u.id = t.user_id
      RETURNING u.*`,
    [hashToken(token), purpose],
  );
  const user = result.rows[0];
  if (!user) throw new AccountError('invalid_token', 'Bağlantı geçersiz ya da süresi dolmuş. Yeni bir bağlantı iste.');
  return user;
}

// --- Akışlar ---

export async function register(input: { name: unknown; email: unknown; password: unknown }): Promise<void> {
  const name = validateName(input.name);
  const email = normalizeEmail(input.email);
  const password = validatePassword(input.password);

  const existing = await findByEmail(email);
  if (existing) {
    // Hesabın varlığını yanıtla değil, e-postayla bildir (şifre sıfırlama bağlantısıyla birlikte).
    const resetToken = await issueToken(existing.id, 'reset_password', RESET_TTL);
    if (resetToken) await sendMail({ to: email, ...accountExistsMail(existing.name, resetToken) });
    return;
  }

  const passwordHash = await hashPassword(password);
  const rows = await query<UserRow>(
    `INSERT INTO users (email, name, password_hash) VALUES ($1, $2, $3)
     ON CONFLICT (lower(email)) DO NOTHING RETURNING *`,
    [email, name, passwordHash],
  );
  const user = rows[0];
  if (!user) return; // Aynı anda başka bir kayıt aldı.
  const token = await issueToken(user.id, 'verify_email', VERIFY_TTL);
  if (token) await sendMail({ to: email, ...verifyEmailMail(name, token) });
}

export async function loginWithPassword(emailInput: unknown, passwordInput: unknown): Promise<SessionUser> {
  let email: string;
  try {
    email = normalizeEmail(emailInput);
  } catch {
    throw new AccountError('invalid_credentials', 'E-posta ya da şifre hatalı.');
  }
  const password = typeof passwordInput === 'string' ? passwordInput.slice(0, PASSWORD_MAX) : '';
  const user = await findByEmail(email);
  const ok = await verifyPassword(password, user?.password_hash ?? null);
  if (!user || !ok) throw new AccountError('invalid_credentials', 'E-posta ya da şifre hatalı.');
  if (!user.email_verified_at) {
    throw new AccountError('email_not_verified', 'Giriş yapmadan önce e-posta adresini doğrulaman gerekiyor. Gelen kutunu kontrol et.');
  }
  return toSession(user);
}

export async function verifyEmail(token: unknown): Promise<SessionUser> {
  return transaction(async (client) => {
    const user = await consumeToken(client, token, 'verify_email');
    await client.query('UPDATE users SET email_verified_at = COALESCE(email_verified_at, now()), updated_at = now() WHERE id = $1', [user.id]);
    return toSession(user);
  });
}

export async function resendVerification(emailInput: unknown): Promise<void> {
  const email = normalizeEmail(emailInput);
  const user = await findByEmail(email);
  if (!user || user.email_verified_at || !user.password_hash) return;
  const token = await issueToken(user.id, 'verify_email', VERIFY_TTL);
  if (token) await sendMail({ to: email, ...verifyEmailMail(user.name, token) });
}

export async function requestPasswordReset(emailInput: unknown): Promise<void> {
  const email = normalizeEmail(emailInput);
  const user = await findByEmail(email);
  if (!user) return;
  const token = await issueToken(user.id, 'reset_password', RESET_TTL);
  if (token) await sendMail({ to: email, ...resetPasswordMail(user.name, token) });
}

export async function resetPassword(token: unknown, passwordInput: unknown): Promise<SessionUser> {
  const password = validatePassword(passwordInput);
  const passwordHash = await hashPassword(password);
  return transaction(async (client) => {
    const user = await consumeToken(client, token, 'reset_password');
    // Bağlantıya tıklamak e-posta sahipliğini de kanıtlar.
    await client.query(
      `UPDATE users SET password_hash = $2, email_verified_at = COALESCE(email_verified_at, now()), updated_at = now() WHERE id = $1`,
      [user.id, passwordHash],
    );
    await client.query(`UPDATE auth_tokens SET used_at = now() WHERE user_id = $1 AND used_at IS NULL`, [user.id]);
    return toSession(user);
  });
}

/** Google ile girişte kullanıcıyı bulur ya da açar; aynı e-postalı şifreli hesap varsa ona bağlar. */
export async function upsertGoogleUser(google: SessionUser): Promise<SessionUser> {
  // Aynı Google hesabı daha önce bağlandıysa (e-postası sonradan değişmiş olabilir) o kayıt.
  const linked = await query<UserRow>('SELECT * FROM users WHERE google_sub = $1', [google.id]);
  if (linked[0]) return toSession(linked[0], google.picture);

  // E-postası doğrulanmamış bir hesaptaki şifreyi, e-postanın sahibi olduğu kanıtlanmamış biri koymuş
  // olabilir (önceden hesap ele geçirme). Google e-postayı doğruladığında o şifre silinir.
  const rows = await query<UserRow>(
    `INSERT INTO users (email, name, google_sub, email_verified_at) VALUES ($1, $2, $3, now())
     ON CONFLICT (lower(email)) DO UPDATE
       SET google_sub = COALESCE(users.google_sub, EXCLUDED.google_sub),
           password_hash = CASE WHEN users.email_verified_at IS NULL THEN NULL ELSE users.password_hash END,
           email_verified_at = COALESCE(users.email_verified_at, now()),
           updated_at = now()
     RETURNING *`,
    [google.email, google.name, google.id],
  );
  return toSession(rows[0], google.picture);
}
