import { NextRequest, NextResponse } from 'next/server';
import { clientIp, isSameOrigin, json, rateLimitedResponse, readJsonBody, takeAll } from '@/server/guard';
import { ttsCharLimiter, ttsRequestLimiter } from '@/server/rate-limits';
import {
  isElevenLabsConfigured,
  isOpenAiTtsConfigured,
  listElevenLabsVoices,
  synthesizeElevenLabs,
  synthesizeOpenAi,
} from '@/server/tts';

// Tanı ucu: kısa bir metni seçilen servisle seslendirip MP3 döner (/test sayfası kullanır).
// Anahtarlar yalnız sunucuda. Seslendirme ucuyla aynı hız sınırlarını paylaşır; metin kısa tutulur.

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const MAX_TEST_CHARS = 500;

function fail(message: string, status: number) {
  return json({ success: false, message }, status);
}

export async function POST(req: NextRequest) {
  if (!isSameOrigin(req)) {
    return fail('İzin verilmeyen kaynak.', 403);
  }

  const read = await readJsonBody(req, 8 * 1024);
  if (!read.ok) {
    return read.response;
  }

  const { text, service } = (read.body ?? {}) as Record<string, unknown>;
  if (typeof text !== 'string' || text.trim().length === 0) {
    return fail('Metin gönderilmedi', 400);
  }
  if (text.length > MAX_TEST_CHARS) {
    return fail(`Test metni en fazla ${MAX_TEST_CHARS} karakter olabilir`, 400);
  }
  if (service !== 'elevenlabs' && service !== 'openai') {
    return fail('Geçersiz servis, "elevenlabs" veya "openai" kullanın', 400);
  }

  const configured = service === 'elevenlabs' ? isElevenLabsConfigured() : isOpenAiTtsConfigured();
  if (!configured) {
    return fail('Bu seslendirme servisi sunucuda yapılandırılmamış', 503);
  }

  if (!takeAll(clientIp(req), [[ttsRequestLimiter, 1], [ttsCharLimiter, text.length]])) {
    return rateLimitedResponse(600);
  }

  try {
    let audio: ArrayBuffer;
    if (service === 'elevenlabs') {
      // Hesaptaki ilk sesi kullan
      const voices = await listElevenLabsVoices();
      if (voices.length === 0) {
        return fail('ElevenLabs hesabınızda kullanılabilir ses bulunamadı', 404);
      }
      audio = await synthesizeElevenLabs({ voiceId: voices[0].id, text });
    } else {
      audio = await synthesizeOpenAi({ role: 'male', text });
    }

    return new NextResponse(audio, {
      status: 200,
      headers: {
        'Content-Type': 'audio/mpeg',
        'Cache-Control': 'no-store',
      },
    });
  } catch (error) {
    console.error(`[api/test-tts] ${service} hatası:`, error);
    return fail('TTS testi şu an yapılamadı', 502);
  }
}
