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

// Metin parçasını seslendirip MP3 (ikili ses) döner. Anahtarlar yalnız sunucuda
// (ELEVENLABS_API_KEY, OPENAI_API_KEY). Uzun podcast metnini istemci parçalara böler ve
// her parçayı ayrı istekle gönderir.
//
// Korumalar (kullanıcı girişi yok): aynı köken, IP başına + toplam saatlik istek sayısı ve
// karakter kotası, girdi doğrulama (parça uzunluğu, ses kimliği biçimi, hız/stil aralığı).

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const VOICE_ID_RE = /^[A-Za-z0-9_-]{1,64}$/;
const MAX_BODY_BYTES = ELEVENLABS_MAX_CHARS * 4 + 1024;

type SpeechInput =
  | { provider: 'elevenlabs'; voiceId: string; text: string; speed?: number; style?: number }
  | { provider: 'openai'; role: OpenAiVoiceRole; text: string; speed?: number };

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

export async function POST(req: NextRequest) {
  if (!isSameOrigin(req)) {
    return json({ error: 'İzin verilmeyen kaynak.' }, 403);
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

  const configured = input.provider === 'elevenlabs' ? isElevenLabsConfigured() : isOpenAiTtsConfigured();
  if (!configured) {
    return json({ error: 'Seslendirme şu an kullanılamıyor.' }, 503);
  }

  if (!takeAll(clientIp(req), [[ttsRequestLimiter, 1], [ttsCharLimiter, input.text.length]])) {
    return rateLimitedResponse(600);
  }

  try {
    const audio = input.provider === 'elevenlabs'
      ? await synthesizeElevenLabs(input)
      : await synthesizeOpenAi(input);

    return new NextResponse(audio, {
      status: 200,
      headers: {
        'Content-Type': 'audio/mpeg',
        'Cache-Control': 'no-store',
      },
    });
  } catch (error) {
    if (error instanceof TtsNotConfiguredError) {
      return json({ error: 'Seslendirme şu an kullanılamıyor.' }, 503);
    }
    console.error(`[api/tts/speech] ${input.provider} hatası:`, error);
    return json({ error: 'Ses şu an oluşturulamadı.' }, 502);
  }
}
