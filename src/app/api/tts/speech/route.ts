import { getSessionUser, isAuthConfigured } from '@/server/session';
import { NextRequest, NextResponse } from 'next/server';
import { clientIp, isSameOrigin, json, rateLimitedResponse, readJsonBody, takeAll } from '@/server/guard';
import { ttsCharLimiter, ttsRequestLimiter } from '@/server/rate-limits';
import {
  ELEVENLABS_MAX_CHARS,
  isElevenLabsConfigured,
  isOpenAiTtsConfigured,
  OPENAI_TTS_MAX_CHARS,
  OpenAiVoiceRole,
  synthesizeElevenLabs,
  synthesizeOpenAi,
  TtsNotConfiguredError,
} from '@/server/tts';
import {
  GeminiNotConfiguredError,
  isGeminiConfigured,
  isGeminiQuotaError,
  quotaRetryAfterSeconds,
} from '@/server/gemini-http';
import { GeminiTurn, synthesizeGemini } from '@/server/gemini-tts';
import type { PodcastAudioRun } from '@/lib/wav';
import { GEMINI_TTS_MAX_CHARS, GEMINI_TTS_MAX_TURNS, isGeminiVoice } from '@/lib/gemini-voices';

// Metin parçasını seslendirip ikili ses döner: ElevenLabs/OpenAI için MP3, Gemini için WAV.
// Anahtarlar yalnız sunucuda (ELEVENLABS_API_KEY, OPENAI_API_KEY, GEMINI_API_KEY). Uzun podcast
// metnini istemci parçalara böler ve her parçayı ayrı istekle gönderir. Gemini parçası, iki
// sunucunun konuşma sıralarını (erkek/kadın) birlikte içerir ve tek seferde iki sesle okunur.
//
// Korumalar (kullanıcı girişi yok): aynı köken, IP başına + toplam saatlik istek sayısı ve
// karakter kotası, girdi doğrulama (parça uzunluğu, ses kimliği biçimi, hız/stil aralığı).

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const VOICE_ID_RE = /^[A-Za-z0-9_-]{1,64}$/;
const MAX_BODY_BYTES = ELEVENLABS_MAX_CHARS * 4 + 1024;

type SpeechInput =
  | { provider: 'elevenlabs'; voiceId: string; text: string; speed?: number; style?: number }
  | { provider: 'openai'; role: OpenAiVoiceRole; text: string; speed?: number }
  | { provider: 'gemini'; turns: GeminiTurn[]; maleVoice: string; femaleVoice: string; chars: number };

type ParsedInput = { ok: true; input: SpeechInput } | { ok: false; error: string };

function optionalNumber(value: unknown, min: number, max: number): number | undefined | null {
  if (value === undefined) return undefined;
  const n = Number(value);
  return Number.isFinite(n) && n >= min && n <= max ? n : null;
}

function parseInput(body: unknown): ParsedInput {
  if (!body || typeof body !== 'object') {
    return { ok: false, error: 'Geçersiz istek gövdesi.' };
  }
  const { provider, text, voiceId, voice, speed, style } = body as Record<string, unknown>;

  if (provider === 'gemini') {
    return parseGeminiInput(body as Record<string, unknown>);
  }
  if (provider !== 'elevenlabs' && provider !== 'openai') {
    return { ok: false, error: 'Geçersiz seslendirme servisi.' };
  }

  const maxChars = provider === 'elevenlabs' ? ELEVENLABS_MAX_CHARS : OPENAI_TTS_MAX_CHARS;
  if (typeof text !== 'string' || text.trim().length === 0) {
    return { ok: false, error: 'Metin boş olamaz.' };
  }
  if (text.length > maxChars) {
    return { ok: false, error: `Metin parçası en fazla ${maxChars} karakter olabilir.` };
  }

  const parsedSpeed = optionalNumber(speed, 0.25, 4);
  if (parsedSpeed === null) {
    return { ok: false, error: 'Geçersiz konuşma hızı.' };
  }

  if (provider === 'elevenlabs') {
    if (typeof voiceId !== 'string' || !VOICE_ID_RE.test(voiceId)) {
      return { ok: false, error: 'Geçersiz ses kimliği.' };
    }
    const parsedStyle = optionalNumber(style, 0, 1);
    if (parsedStyle === null) {
      return { ok: false, error: 'Geçersiz vurgu değeri.' };
    }
    return { ok: true, input: { provider, voiceId, text, speed: parsedSpeed, style: parsedStyle } };
  }

  if (voice !== 'male' && voice !== 'female') {
    return { ok: false, error: 'Geçersiz ses seçimi.' };
  }
  return { ok: true, input: { provider, role: voice, text, speed: parsedSpeed } };
}

function parseGeminiInput({ turns, maleVoice, femaleVoice }: Record<string, unknown>): ParsedInput {
  if (!isGeminiVoice(maleVoice) || !isGeminiVoice(femaleVoice)) {
    return { ok: false, error: 'Geçersiz ses seçimi.' };
  }
  if (!Array.isArray(turns) || turns.length === 0 || turns.length > GEMINI_TTS_MAX_TURNS) {
    return { ok: false, error: `Konuşma sırası sayısı 1 ile ${GEMINI_TTS_MAX_TURNS} arasında olmalı.` };
  }

  const parsedTurns: GeminiTurn[] = [];
  let chars = 0;
  for (const turn of turns) {
    const { speaker, text } = (turn ?? {}) as Record<string, unknown>;
    if (speaker !== 'male' && speaker !== 'female') {
      return { ok: false, error: 'Geçersiz konuşmacı.' };
    }
    if (typeof text !== 'string' || text.trim().length === 0) {
      return { ok: false, error: 'Metin boş olamaz.' };
    }
    chars += text.length;
    parsedTurns.push({ speaker, text: text.trim() });
  }
  if (chars > GEMINI_TTS_MAX_CHARS) {
    return { ok: false, error: `Metin parçası en fazla ${GEMINI_TTS_MAX_CHARS} karakter olabilir.` };
  }

  return { ok: true, input: { provider: 'gemini', turns: parsedTurns, maleVoice, femaleVoice, chars } };
}

function isProviderConfigured(input: SpeechInput): boolean {
  switch (input.provider) {
    case 'elevenlabs':
      return isElevenLabsConfigured();
    case 'openai':
      return isOpenAiTtsConfigured();
    case 'gemini':
      return isGeminiConfigured();
  }
}

async function synthesize(input: SpeechInput): Promise<{ audio: Uint8Array | ArrayBuffer; contentType: string; runs?: PodcastAudioRun[] }> {
  switch (input.provider) {
    case 'elevenlabs':
      return { audio: await synthesizeElevenLabs(input), contentType: 'audio/mpeg' };
    case 'openai':
      return { audio: await synthesizeOpenAi(input), contentType: 'audio/mpeg' };
    case 'gemini': {
      const { wav, runs } = await synthesizeGemini(input);
      return { audio: wav, contentType: 'audio/wav', runs };
    }
  }
}

export async function POST(req: NextRequest) {
  if (!isSameOrigin(req)) {
    return json({ error: 'İzin verilmeyen kaynak.' }, 403);
  }
  // Ücretli üretim yalnız giriş yapmış kullanıcıya açık (giriş sistemi kuruluysa).
  if (isAuthConfigured() && !getSessionUser(req)) {
    return json({ error: 'Bu işlem için giriş yapmalısınız.', loginRequired: true }, 401);
  }

  const read = await readJsonBody(req, MAX_BODY_BYTES);
  if (!read.ok) {
    return read.response;
  }

  const parsed = parseInput(read.body);
  if (!parsed.ok) {
    return json({ error: parsed.error }, 400);
  }
  const { input } = parsed;

  if (!isProviderConfigured(input)) {
    return json({ error: 'Seslendirme şu an kullanılamıyor.' }, 503);
  }

  const chars = input.provider === 'gemini' ? input.chars : input.text.length;
  if (!takeAll(clientIp(req), [[ttsRequestLimiter, 1], [ttsCharLimiter, chars]])) {
    return rateLimitedResponse(600);
  }

  try {
    const { audio, contentType, runs } = await synthesize(input);

    return new NextResponse(audio as BodyInit, {
      status: 200,
      headers: {
        'Content-Type': contentType,
        'Cache-Control': 'no-store',
        ...(runs && { 'X-Podcast-Audio-Runs': JSON.stringify(runs) }),
      },
    });
  } catch (error) {
    if (error instanceof TtsNotConfiguredError || error instanceof GeminiNotConfiguredError) {
      return json({ error: 'Seslendirme şu an kullanılamıyor.' }, 503);
    }
    if (isGeminiQuotaError(error)) {
      // Sağlayıcı kotası (ör. ücretsiz katmanın günlük sınırı): kullanıcıya ne olduğunu söyle.
      console.warn(`[api/tts/speech] gemini kotası dolu: ${error.message.slice(0, 200)}`);
      return json(
        { error: 'Seslendirme kotası şu an dolu. Lütfen daha sonra tekrar deneyin.' },
        429,
        { 'Retry-After': String(quotaRetryAfterSeconds(error)) },
      );
    }
    console.error(`[api/tts/speech] ${input.provider} hatası:`, error);
    return json({ error: 'Ses şu an oluşturulamadı.' }, 502);
  }
}
