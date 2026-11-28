import { getSessionUser, isAuthConfigured } from '@/server/session';
import { NextRequest } from 'next/server';
import { generatePodcastDialog as generateGeminiDialog, GeminiNotConfiguredError, isGeminiConfigured } from '@/server/gemini';
import {
  CHAT_PROVIDERS,
  ChatProvider,
  ChatProviderNotConfiguredError,
  generateChatPodcastDialog,
  isChatProviderConfigured,
} from '@/server/chat-providers';
import { isGeminiQuotaError, quotaRetryAfterSeconds } from '@/server/gemini-http';
import { clientIp, envNumber, isSameOrigin, json, rateLimitedResponse, readJsonBody, takeAll } from '@/server/guard';
import { dialogLimiter } from '@/server/rate-limits';

// Podcast diyaloğu üretme ucu. Sağlayıcı anahtarları yalnız sunucuda durur
// (GEMINI_API_KEY, OPENAI_API_KEY, GROK_API_KEY, DEEPSEEK_API_KEY); tarayıcı yalnız bu uca
// metin gönderir. Uç işi sabittir (metni podcast diyaloğuna çevirmek); model ve istem sunucuda
// belirlenir, istemci yalnız içerik, süre, dil ve listeden bir sağlayıcı seçer.
//
// Korumalar (uygulamada kullanıcı girişi olmadığı için oturum kontrolü yok):
//   - Aynı köken kontrolü (Origin başlığı bu sitenin adresi olmalı)
//   - IP başına ve toplam saatlik hız sınırı (bellek içi, sunucu örneği başına; tüm sağlayıcılar ortak)
//   - Girdi doğrulama ve uzunluk sınırı

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const MAX_TEXT_CHARS = envNumber(process.env.PODCAST_MAX_TEXT_CHARS, 60_000);
const LANGUAGE_RE = /^[a-z]{2}(-[A-Z]{2})?$/;

type DialogProvider = 'gemini' | ChatProvider;
const PROVIDERS: readonly DialogProvider[] = ['gemini', ...CHAT_PROVIDERS];

function isProvider(value: unknown): value is DialogProvider {
  return typeof value === 'string' && (PROVIDERS as readonly string[]).includes(value);
}

function isConfigured(provider: DialogProvider): boolean {
  return provider === 'gemini' ? isGeminiConfigured() : isChatProviderConfigured(provider);
}

type ParsedInput =
  | { ok: true; provider: DialogProvider; text: string; targetDuration: number; outputLanguage: string }
  | { ok: false; error: string };

function parseInput(body: unknown): ParsedInput {
  if (!body || typeof body !== 'object') {
    return { ok: false, error: 'Geçersiz istek gövdesi.' };
  }
  const { provider, text, targetDuration, outputLanguage } = body as Record<string, unknown>;

  // Sağlayıcı belirtilmezse Gemini (bu uç ilk eklendiğindeki davranış).
  const selected = provider === undefined ? 'gemini' : provider;
  if (!isProvider(selected)) {
    return { ok: false, error: 'Geçersiz model seçimi.' };
  }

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

  return { ok: true, provider: selected, text, targetDuration: Math.round(duration), outputLanguage: language };
}

export async function POST(req: NextRequest) {
  if (!isSameOrigin(req)) {
    return json({ error: 'İzin verilmeyen kaynak.' }, 403);
  }
  // Ücretli üretim yalnız giriş yapmış kullanıcıya açık (giriş sistemi kuruluysa).
  if (isAuthConfigured() && !getSessionUser(req)) {
    return json({ error: 'Bu işlem için giriş yapmalısınız.', loginRequired: true }, 401);
  }

  // UTF-8'de bir karakter en fazla 4 bayt; gövde bu sınırı aşarsa okumayı keser.
  const read = await readJsonBody(req, MAX_TEXT_CHARS * 4 + 1024);
  if (!read.ok) {
    return read.response;
  }

  const input = parseInput(read.body);
  if (!input.ok) {
    return json({ error: input.error }, 400);
  }
  if (!isConfigured(input.provider)) {
    return json({ error: 'Bu model şu an kullanılamıyor.' }, 503);
  }

  if (!takeAll(clientIp(req), [[dialogLimiter, 1]])) {
    return rateLimitedResponse(600);
  }

  const dialogInput = {
    text: input.text,
    targetDuration: input.targetDuration,
    outputLanguage: input.outputLanguage,
  };

  try {
    const script = input.provider === 'gemini'
      ? await generateGeminiDialog(dialogInput)
      : await generateChatPodcastDialog(input.provider, dialogInput);
    return json({ script });
  } catch (error) {
    if (error instanceof GeminiNotConfiguredError || error instanceof ChatProviderNotConfiguredError) {
      return json({ error: 'Bu model şu an kullanılamıyor.' }, 503);
    }
    if (isGeminiQuotaError(error)) {
      console.warn(`[api/podcast/dialog] gemini kotası dolu: ${error.message.slice(0, 200)}`);
      return json(
        { error: 'Yapay zekâ kotası şu an dolu. Lütfen daha sonra tekrar deneyin.' },
        429,
        { 'Retry-After': String(quotaRetryAfterSeconds(error)) },
      );
    }
    console.error(`[api/podcast/dialog] ${input.provider} hatası:`, error);
    return json({ error: 'Podcast diyaloğu şu an oluşturulamadı.' }, 502);
  }
}
