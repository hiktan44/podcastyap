import { NextRequest, NextResponse } from 'next/server';
import { generatePodcastDialog, GeminiNotConfiguredError, isGeminiConfigured } from '@/server/gemini';

// Podcast diyaloğu üretme ucu. Gemini anahtarı yalnız sunucuda (GEMINI_API_KEY) durur;
// tarayıcı yalnız bu uca metin gönderir. Uç işi sabittir (metni podcast diyaloğuna çevirmek);
// model ve istem sunucuda belirlenir, istemci yalnız içerik gönderir.
//
// Korumalar (uygulamada kullanıcı girişi olmadığı için oturum kontrolü yok):
//   - Aynı köken kontrolü (Origin başlığı bu sitenin adresi olmalı)
//   - IP başına ve toplam saatlik hız sınırı (bellek içi, sunucu örneği başına)
//   - Girdi doğrulama ve uzunluk sınırı

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const MAX_TEXT_CHARS = Number(process.env.PODCAST_MAX_TEXT_CHARS) || 60_000;
const IP_LIMIT_PER_HOUR = Number(process.env.PODCAST_RATE_LIMIT_PER_IP) || 10;
const GLOBAL_LIMIT_PER_HOUR = Number(process.env.PODCAST_RATE_LIMIT_GLOBAL) || 200;
const WINDOW_MS = 60 * 60 * 1000;
const LANGUAGE_RE = /^[a-z]{2}(-[A-Z]{2})?$/;

const ipHits = new Map<string, number[]>();
let globalHits: number[] = [];

function json(body: unknown, status = 200, headers?: Record<string, string>) {
  return NextResponse.json(body, { status, headers });
}

function withinWindow(hits: number[], now: number): number[] {
  return hits.filter((t) => now - t < WINDOW_MS);
}

function isRateLimited(ip: string): boolean {
  const now = Date.now();
  globalHits = withinWindow(globalHits, now);
  const mine = withinWindow(ipHits.get(ip) ?? [], now);

  if (mine.length >= IP_LIMIT_PER_HOUR || globalHits.length >= GLOBAL_LIMIT_PER_HOUR) {
    ipHits.set(ip, mine);
    return true;
  }

  mine.push(now);
  globalHits.push(now);
  ipHits.set(ip, mine);

  if (ipHits.size > 10_000) {
    ipHits.forEach((hits, key) => {
      if (withinWindow(hits, now).length === 0) ipHits.delete(key);
    });
  }
  return false;
}

function clientIp(req: NextRequest): string {
  return (
    req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    req.headers.get('x-real-ip') ||
    'unknown'
  );
}

function isSameOrigin(req: NextRequest): boolean {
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

type ParsedInput =
  | { ok: true; text: string; targetDuration: number; outputLanguage: string }
  | { ok: false; error: string };

function parseInput(body: unknown): ParsedInput {
  if (!body || typeof body !== 'object') {
    return { ok: false, error: 'Geçersiz istek gövdesi.' };
  }
  const { text, targetDuration, outputLanguage } = body as Record<string, unknown>;

  if (typeof text !== 'string' || text.trim().length === 0) {
    return { ok: false, error: 'Metin boş olamaz.' };
  }
  if (text.length > MAX_TEXT_CHARS) {
    return { ok: false, error: `Metin en fazla ${MAX_TEXT_CHARS} karakter olabilir.` };
  }

  const duration = targetDuration === undefined ? 10 : Number(targetDuration);
  if (!Number.isFinite(duration) || duration < 1 || duration > 60) {
    return { ok: false, error: 'Süre 1 ile 60 dakika arasında olmalı.' };
  }

  const language = outputLanguage === undefined ? 'tr' : outputLanguage;
  if (typeof language !== 'string' || !LANGUAGE_RE.test(language)) {
    return { ok: false, error: 'Geçersiz dil kodu.' };
  }

  return { ok: true, text, targetDuration: Math.round(duration), outputLanguage: language };
}

export async function POST(req: NextRequest) {
  if (!isSameOrigin(req)) {
    return json({ error: 'İzin verilmeyen kaynak.' }, 403);
  }
  if (!isGeminiConfigured()) {
    return json({ error: 'Bu model şu an kullanılamıyor.' }, 503);
  }

  // UTF-8'de bir karakter en fazla 4 bayt; gövdeyi okumadan önce kaba üst sınır.
  const contentLength = Number(req.headers.get('content-length') ?? 0);
  if (contentLength > MAX_TEXT_CHARS * 4 + 1024) {
    return json({ error: 'İstek çok büyük.' }, 413);
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return json({ error: 'Geçersiz JSON.' }, 400);
  }

  const input = parseInput(body);
  if (!input.ok) {
    return json({ error: input.error }, 400);
  }

  if (isRateLimited(clientIp(req))) {
    return json(
      { error: 'Çok fazla istek. Lütfen biraz sonra tekrar deneyin.' },
      429,
      { 'Retry-After': '600' },
    );
  }

  try {
    const script = await generatePodcastDialog({
      text: input.text,
      targetDuration: input.targetDuration,
      outputLanguage: input.outputLanguage,
    });
    return json({ script });
  } catch (error) {
    if (error instanceof GeminiNotConfiguredError) {
      return json({ error: 'Bu model şu an kullanılamıyor.' }, 503);
    }
    console.error('[api/podcast/dialog] Gemini hatası:', error);
    return json({ error: 'Podcast diyaloğu şu an oluşturulamadı.' }, 502);
  }
}
