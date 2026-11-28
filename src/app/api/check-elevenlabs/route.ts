import { NextRequest } from 'next/server';
import { clientIp, json, rateLimitedResponse, takeAll } from '@/server/guard';
import { lookupLimiter } from '@/server/rate-limits';
import { checkElevenLabs } from '@/server/tts';

// Tanı ucu: ElevenLabs anahtarı sunucuda tanımlı mı ve bağlantı çalışıyor mu.
// Anahtar yalnız sunucuda (ELEVENLABS_API_KEY); sağlayıcının hata gövdesi istemciye dönmez.

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  if (!takeAll(clientIp(req), [[lookupLimiter, 1]])) {
    return rateLimitedResponse(300);
  }

  const result = await checkElevenLabs();
  if (!result.success) {
    return json({ success: false, message: result.message }, 503);
  }

  return json({
    success: true,
    message: result.message,
    voices: (result.voices ?? []).slice(0, 3).map(({ id, name }) => ({ id, name })), // İlk 3 sesi göster
  });
}
