// SUNUCU TARAFI: Gemini API anahtarı yalnız burada okunur.
// Bu dosya yalnız src/app/api/podcast/dialog/route.ts tarafından import edilir.
// GEMINI_API_KEY bir NEXT_PUBLIC_ değişkeni DEĞİLDİR; Next.js onu istemci paketine gömmez.

if (typeof window !== 'undefined') {
  throw new Error('src/server/gemini.ts yalnız sunucuda çalışır; istemci kodundan import etmeyin.');
}

const DEFAULT_MODEL = 'gemini-4-hydrogen';
const DEFAULT_API_URL = 'https://generativelanguage.googleapis.com/v1beta';
const REQUEST_TIMEOUT_MS = 90_000;

// Geçici hatalarda (yoğunluk 503, hız sınırı 429, 5xx, bağlantı kopması) tekrar deneme.
// Başarısız istekler token harcamaz; zaman aşımı ve 4xx hataları tekrar denenmez.
const MAX_ATTEMPTS = 3;
const TOTAL_BUDGET_MS = 120_000;
const BASE_RETRY_DELAY_MS = 1_000;
// Sağlayıcı bundan uzun beklemeyi isterse (ör. kota dolu) tekrar denemek yerine hemen hata döner.
const MAX_RETRY_DELAY_MS = 8_000;
// Kalan süre bundan azsa yeni deneme başlatılmaz.
const MIN_ATTEMPT_BUDGET_MS = 15_000;
const RETRYABLE_STATUSES = new Set([429, 500, 502, 503, 504]);

export class GeminiNotConfiguredError extends Error {}

class GeminiRequestError extends Error {
  readonly retryable: boolean;
  readonly retryAfterMs: number | undefined;

  constructor(message: string, retryable: boolean, retryAfterMs?: number) {
    super(message);
    this.name = 'GeminiRequestError';
    this.retryable = retryable;
    this.retryAfterMs = retryAfterMs;
  }
}

export interface PodcastDialogInput {
  text: string;
  targetDuration: number;
  outputLanguage: string;
}

export function isGeminiConfigured(): boolean {
  return Boolean(process.env.GEMINI_API_KEY);
}

/**
 * Metinden "Erkek:" / "Kadın:" etiketli podcast diyaloğu üretir.
 * Kaynak metin çok kısaysa boş dize döner (eski istemci davranışıyla aynı).
 */
export async function generatePodcastDialog(input: PodcastDialogInput): Promise<string> {
  if (input.text.trim().length < 50) {
    return '';
  }

  const generated = await callGemini(buildPrompt(input));
  return containsErkekKadin(generated) ? generated : formatPodcastDialogue(generated);
}

function buildPrompt({ text, targetDuration, outputLanguage }: PodcastDialogInput): string {
  const languageInstruction = outputLanguage === 'tr'
    ? 'Diyalog Türkçe olmalı'
    : `Diyalog ${outputLanguage} dilinde olmalı`;

  return `
Aşağıdaki metni, ${targetDuration} dakika uzunluğunda bir podcast diyaloğuna dönüştür.

Sunucular:
1. Murat (Erkek): Tecrübeli bir podcast sunucusu. Konuları derinlemesine ele alır.
2. Elif (Kadın): Akıcı anlatımı olan, konuları basitleştirmeyi seven bir sunucu.

Format Kuralları:
1. Her konuşmacının cümlesi yeni bir satırda başlamalı
2. Erkek sunucu için "Erkek:", kadın sunucu için "Kadın:" prefixi kullan
3. TAMAMEN ${targetDuration} DAKİKA UZUNLUĞUNDA bir podcast olacak şekilde hazırla
4. ${languageInstruction}

İşlenecek metin:
${text}
  `;
}

async function callGemini(prompt: string): Promise<string> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new GeminiNotConfiguredError('GEMINI_API_KEY tanımlı değil');
  }

  const baseUrl = (process.env.GEMINI_API_URL || DEFAULT_API_URL).replace(/\/$/, '');
  const model = process.env.GEMINI_TEXT_MODEL || DEFAULT_MODEL;
  const url = `${baseUrl}/models/${encodeURIComponent(model)}:generateContent`;
  const body = JSON.stringify({
    contents: [{ parts: [{ text: prompt }] }],
    generationConfig: {
      maxOutputTokens: 16384,
      thinkingConfig: { thinkingLevel: 'LOW' },
    },
  });

  const deadline = Date.now() + TOTAL_BUDGET_MS;
  for (let attempt = 1; ; attempt++) {
    try {
      return await requestGemini(url, apiKey, body, Math.min(REQUEST_TIMEOUT_MS, deadline - Date.now()));
    } catch (error) {
      if (!(error instanceof GeminiRequestError) || !error.retryable || attempt >= MAX_ATTEMPTS) {
        throw error;
      }
      const delay = error.retryAfterMs ?? backoffDelay(attempt);
      if (delay > MAX_RETRY_DELAY_MS || deadline - Date.now() - delay < MIN_ATTEMPT_BUDGET_MS) {
        throw error;
      }
      console.warn(
        `[gemini] ${attempt}. deneme başarısız (${error.message.slice(0, 120)}); ${delay} ms sonra tekrar denenecek`,
      );
      await sleep(delay);
    }
  }
}

async function requestGemini(url: string, apiKey: string, body: string, timeoutMs: number): Promise<string> {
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
      );
    }

    const data = await response.json();
    const parts: Array<{ thought?: boolean; text?: string }> = data?.candidates?.[0]?.content?.parts ?? [];
    const text = parts
      .filter((p) => !p.thought && typeof p.text === 'string')
      .map((p) => p.text as string)
      .join('')
      .trim();

    if (!text) {
      throw new Error('Gemini API boş yanıt döndü');
    }
    return text;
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

function containsErkekKadin(text: string): boolean {
  return text.includes('Erkek:') && text.includes('Kadın:');
}

/**
 * Etiketsiz satırlara sırayla "Erkek:" / "Kadın:" ekler.
 */
function formatPodcastDialogue(text: string): string {
  const lines = text.split('\n');
  let result = '';
  let isErkek = true;

  result += 'Erkek: Merhaba değerli dinleyiciler, podcast yayınımıza hoş geldiniz.\n\n';
  result += 'Kadın: Bugün sizlerle çok önemli bir konuyu ele alacağız.\n\n';

  lines.forEach((line) => {
    if (!line.trim()) {
      result += '\n';
      return;
    }
    if (line.startsWith('Erkek:') || line.startsWith('Kadın:')) {
      result += line + '\n\n';
      isErkek = !line.startsWith('Erkek:');
    } else {
      result += `${isErkek ? 'Erkek' : 'Kadın'}: ${line.trim()}\n\n`;
      isErkek = !isErkek;
    }
  });

  if (lines.length < 10) {
    result += 'Erkek: Bizi dinlediğiniz için teşekkür ederiz.\n\n';
    result += 'Kadın: Bir sonraki bölümde tekrar görüşmek üzere!';
  }

  return result;
}
