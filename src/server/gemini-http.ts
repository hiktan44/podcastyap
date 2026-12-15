// SUNUCU TARAFI: Gemini API'ye ortak istek katmanı (anahtar, zaman aşımı, tekrar deneme).
// GEMINI_API_KEY yalnız burada okunur; NEXT_PUBLIC_ değişkeni DEĞİLDİR.
// Bu dosya yalnız src/server/gemini.ts ve src/server/gemini-tts.ts tarafından import edilir.

if (typeof window !== 'undefined') {
  throw new Error('src/server/gemini-http.ts yalnız sunucuda çalışır; istemci kodundan import etmeyin.');
}

const DEFAULT_API_URL = 'https://generativelanguage.googleapis.com/v1beta';

// Geçici hatalarda (yoğunluk 503, hız sınırı 429, 5xx, bağlantı kopması) tekrar deneme.
// Başarısız istekler token harcamaz; zaman aşımı ve 4xx hataları tekrar denenmez.
const MAX_ATTEMPTS = 3;
const BASE_RETRY_DELAY_MS = 1_000;
// Sağlayıcı bundan uzun beklemeyi isterse (ör. kota dolu) tekrar denemek yerine hemen hata döner.
const MAX_RETRY_DELAY_MS = 8_000;
// Kalan süre bundan azsa yeni deneme başlatılmaz.
const MIN_ATTEMPT_BUDGET_MS = 15_000;
const RETRYABLE_STATUSES = new Set([429, 500, 502, 503, 504]);

export class GeminiNotConfiguredError extends Error {}

export class GeminiRequestError extends Error {
  readonly retryable: boolean;
  readonly retryAfterMs: number | undefined;
  /** Gemini'nin HTTP durum kodu (bağlantı hatası ve zaman aşımında yok). */
  readonly status: number | undefined;

  constructor(message: string, retryable: boolean, retryAfterMs?: number, status?: number) {
    super(message);
    this.name = 'GeminiRequestError';
    this.retryable = retryable;
    this.retryAfterMs = retryAfterMs;
    this.status = status;
  }
}

/** Gemini kotası ya da hız sınırı (429), tekrar denemelerden sonra da dolu. */
export function isGeminiQuotaError(error: unknown): error is GeminiRequestError {
  return error instanceof GeminiRequestError && error.status === 429;
}

/** İstemciye önerilecek bekleme (saniye): Gemini'nin istediği süre, bilinmiyorsa 1 saat. */
export function quotaRetryAfterSeconds(error: GeminiRequestError): number {
  return error.retryAfterMs !== undefined ? Math.max(1, Math.ceil(error.retryAfterMs / 1000)) : 3600;
}

export function isGeminiConfigured(): boolean {
  return Boolean(process.env.GEMINI_API_KEY);
}

export interface GeminiPostOptions {
  /** Tek denemenin zaman aşımı. */
  timeoutMs: number;
  /** Tüm denemelerin toplam süre bütçesi. */
  budgetMs: number;
  /** Kayıtlardaki etiket. */
  label: string;
  /** Sağlayıcının istediği bekleme bundan uzunsa tekrar denenmez (varsayılan 8 sn). */
  maxRetryDelayMs?: number;
}

/**
 * Gemini API'ye JSON POST eder, geçici hatalarda tekrar dener ve ayrıştırılmış JSON döner.
 * `path` taban adrese göre yoldur (ör. "models/x:generateContent" ya da "interactions").
 */
export async function postGemini(path: string, payload: unknown, options: GeminiPostOptions): Promise<unknown> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new GeminiNotConfiguredError('GEMINI_API_KEY tanımlı değil');
  }

  const baseUrl = (process.env.GEMINI_API_URL || DEFAULT_API_URL).replace(/\/$/, '');
  const url = `${baseUrl}/${path.replace(/^\//, '')}`;
  const body = JSON.stringify(payload);

  const deadline = Date.now() + options.budgetMs;
  for (let attempt = 1; ; attempt++) {
    try {
      return await requestOnce(url, apiKey, body, Math.min(options.timeoutMs, deadline - Date.now()));
    } catch (error) {
      if (!(error instanceof GeminiRequestError) || !error.retryable || attempt >= MAX_ATTEMPTS) {
        throw error;
      }
      const delay = error.retryAfterMs ?? backoffDelay(attempt);
      if (delay > (options.maxRetryDelayMs ?? MAX_RETRY_DELAY_MS) || deadline - Date.now() - delay < MIN_ATTEMPT_BUDGET_MS) {
        throw error;
      }
      console.warn(
        `[${options.label}] ${attempt}. deneme başarısız (${error.message.slice(0, 120)}); ${delay} ms sonra tekrar denenecek`,
      );
      await sleep(delay);
    }
  }
}

async function requestOnce(url: string, apiKey: string, body: string, timeoutMs: number): Promise<unknown> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  try {
    let response: Response;
    try {
      response = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          // Anahtar URL'de değil başlıkta: sunucu/proxy erişim kayıtlarına düşmez.
          'x-goog-api-key': apiKey,
        },
        body,
        signal: controller.signal,
      });
    } catch (error) {
      if (controller.signal.aborted) {
        throw new GeminiRequestError('Gemini isteği zaman aşımına uğradı', false);
      }
      // Bağlantı kurulamadı ya da koptu: geçici sayılır.
      throw new GeminiRequestError(`Gemini bağlantı hatası: ${String(error)}`, true);
    }

    if (!response.ok) {
      const errorBody = await response.text().catch(() => '');
      // Ayrıntı yalnız sunucu kaydına gider; istemciye genel hata döner.
      throw new GeminiRequestError(
        `Gemini API hatası: ${response.status} ${errorBody.slice(0, 500)}`,
        RETRYABLE_STATUSES.has(response.status),
        retryAfterMs(response, errorBody),
        response.status,
      );
    }

    return await response.json();
  } catch (error) {
    if (controller.signal.aborted && !(error instanceof GeminiRequestError)) {
      throw new GeminiRequestError('Gemini isteği zaman aşımına uğradı', false);
    }
    throw error;
  } finally {
    clearTimeout(timeoutId);
  }
}

/** Sağlayıcının istediği bekleme süresi: Retry-After başlığı ya da Gemini'nin RetryInfo.retryDelay alanı. */
function retryAfterMs(response: Response, errorBody: string): number | undefined {
  const header = response.headers.get('retry-after');
  if (header) {
    const seconds = Number(header);
    if (Number.isFinite(seconds)) {
      return Math.max(0, seconds * 1000);
    }
    const date = Date.parse(header);
    if (!Number.isNaN(date)) {
      return Math.max(0, date - Date.now());
    }
  }
  const match = /"retryDelay"\s*:\s*"(\d+(?:\.\d+)?)s"/.exec(errorBody);
  return match ? Math.round(Number(match[1]) * 1000) : undefined;
}

/** Üstel bekleme + rastgele sapma: 1. tekrar ~1-1,5 sn, 2. tekrar ~2-2,5 sn. */
function backoffDelay(attempt: number): number {
  return BASE_RETRY_DELAY_MS * 2 ** (attempt - 1) + Math.floor(Math.random() * (BASE_RETRY_DELAY_MS / 2));
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
