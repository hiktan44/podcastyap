// SUNUCU TARAFI: API uçlarının ortak korumaları.
// Uygulamada kullanıcı girişi yok, bu yüzden oturum kontrolü yapılamıyor. Bunun yerine her uç
// aynı köken kontrolü, IP başına + toplam hız sınırı ve sınırlı gövde okuma uygular.
// Hız sınırı bellek içidir: sunucu örneği başına tutulur, yeniden başlatmada sıfırlanır.

import { NextRequest, NextResponse } from 'next/server';

if (typeof window !== 'undefined') {
  throw new Error('src/server/guard.ts yalnız sunucuda çalışır; istemci kodundan import etmeyin.');
}

export const HOUR_MS = 60 * 60 * 1000;

export function json(body: unknown, status = 200, headers?: Record<string, string>) {
  return NextResponse.json(body, { status, headers });
}

export function rateLimitedResponse(retryAfterSeconds = 600) {
  return json(
    { error: 'Çok fazla istek. Lütfen biraz sonra tekrar deneyin.' },
    429,
    { 'Retry-After': String(retryAfterSeconds) },
  );
}

/** Pozitif sayı olan ortam değişkenini okur; değilse varsayılanı döner. */
export function envNumber(value: string | undefined, fallback: number): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

/**
 * Hız sınırı için istemci IP'si. Hangi başlığa güvenileceği barındırma ortamına bağlıdır:
 * yalnız önündeki ters vekilin (Traefik, Netlify vb.) kendisinin yazdığı ve istemcinin
 * gönderdiğini ezdiği başlık güvenilirdir. CLIENT_IP_HEADER ile o başlık seçilir
 * (ör. "x-real-ip"); tanımlı değilse X-Forwarded-For'un ilk değeri, sonra X-Real-IP kullanılır.
 * Başlık taklit edilse bile toplam (global) sınır harcamayı yine sınırlar.
 */
export function clientIp(req: NextRequest): string {
  const trustedHeader = process.env.CLIENT_IP_HEADER?.trim().toLowerCase();
  if (trustedHeader) {
    return req.headers.get(trustedHeader)?.split(',')[0]?.trim() || 'unknown';
  }
  return (
    req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    req.headers.get('x-real-ip') ||
    'unknown'
  );
}

/**
 * Origin başlığı bu sitenin adresi (veya PODCAST_ALLOWED_ORIGINS listesindeki bir adres) mi.
 * Tarayıcı aynı kökenli POST isteklerinde Origin gönderir; başka sitelerden gelen
 * çağrıları ve Origin göndermeyen istemcileri reddeder.
 */
export function isSameOrigin(req: NextRequest): boolean {
  const origin = req.headers.get('origin');
  if (!origin) return false;

  let originHost: string;
  try {
    originHost = new URL(origin).host;
  } catch {
    return false;
  }

  const host = req.headers.get('x-forwarded-host') ?? req.headers.get('host');
  const extraOrigins = (process.env.PODCAST_ALLOWED_ORIGINS ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  return originHost === host || extraOrigins.includes(origin);
}

interface Hit {
  t: number;
  units: number;
}

/**
 * Kayan pencereli hız sınırlayıcı. Her kayıt bir ağırlık taşır (istek sayısı için 1,
 * karakter kotası için metin uzunluğu). Hem IP başına hem toplam üst sınır uygular.
 */
export class RateLimiter {
  private ipHits = new Map<string, Hit[]>();
  private globalHits: Hit[] = [];

  constructor(
    private readonly perIp: number,
    private readonly global: number,
    private readonly windowMs: number = HOUR_MS,
  ) {}

  private prune(hits: Hit[], now: number): Hit[] {
    return hits.filter((h) => now - h.t < this.windowMs);
  }

  private static sum(hits: Hit[]): number {
    return hits.reduce((total, h) => total + h.units, 0);
  }

  /** Kota yetiyor mu; kayıt eklemez. */
  canTake(ip: string, units = 1): boolean {
    const now = Date.now();
    this.globalHits = this.prune(this.globalHits, now);
    const mine = this.prune(this.ipHits.get(ip) ?? [], now);
    this.ipHits.set(ip, mine);
    return (
      RateLimiter.sum(mine) + units <= this.perIp &&
      RateLimiter.sum(this.globalHits) + units <= this.global
    );
  }

  take(ip: string, units = 1): void {
    const now = Date.now();
    const hit = { t: now, units };
    this.globalHits.push(hit);
    const mine = this.ipHits.get(ip) ?? [];
    mine.push(hit);
    this.ipHits.set(ip, mine);

    if (this.ipHits.size > 10_000) {
      this.ipHits.forEach((hits, key) => {
        if (this.prune(hits, now).length === 0) this.ipHits.delete(key);
      });
    }
  }
}

/** Sınırlayıcıların hepsi izin verirse hepsine yazar ve true döner; biri bile doluysa hiçbirine yazmaz. */
export function takeAll(ip: string, limits: Array<[RateLimiter, number]>): boolean {
  if (!limits.every(([limiter, units]) => limiter.canTake(ip, units))) {
    return false;
  }
  limits.forEach(([limiter, units]) => limiter.take(ip, units));
  return true;
}

type BodyFailure = { ok: false; response: NextResponse };
type ReadJsonResult = { ok: true; body: unknown } | BodyFailure;
type ReadBytesResult = { ok: true; bytes: Uint8Array } | BodyFailure;

/** Content-Length yanlış ya da eksik olsa da istek gövdesini belirtilen boyutta keser. */
export async function readBytesBody(req: NextRequest, maxBytes: number): Promise<ReadBytesResult> {
  const tooLarge = (): BodyFailure => ({ ok: false, response: json({ error: 'İstek çok büyük.' }, 413) });
  const invalid = (): BodyFailure => ({ ok: false, response: json({ error: 'İstek gövdesi eksik.' }, 400) });

  if (Number(req.headers.get('content-length') ?? 0) > maxBytes) {
    return tooLarge();
  }
  if (!req.body) {
    return invalid();
  }

  const reader = req.body.getReader();
  const chunks: Uint8Array[] = [];
  let received = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    received += value.byteLength;
    if (received > maxBytes) {
      await reader.cancel().catch(() => undefined);
      return tooLarge();
    }
    chunks.push(value);
  }

  const bytes = new Uint8Array(received);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }

  return { ok: true, bytes };
}

export async function readJsonBody(req: NextRequest, maxBytes: number): Promise<ReadJsonResult> {
  const invalid = (): BodyFailure => ({ ok: false, response: json({ error: 'Geçersiz JSON.' }, 400) });
  if (!req.body) return invalid();
  const result = await readBytesBody(req, maxBytes);
  if (!result.ok) return result;
  try {
    return { ok: true, body: JSON.parse(new TextDecoder().decode(result.bytes)) };
  } catch {
    return invalid();
  }
}

/** Zaman aşımlı fetch: sağlayıcı yanıt vermezse isteği keser. */
export async function fetchWithTimeout(url: string, init: RequestInit, timeoutMs: number): Promise<Response> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timeoutId);
  }
}
