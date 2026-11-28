import { NextRequest } from 'next/server';
import { clientIp, json, rateLimitedResponse, takeAll } from '@/server/guard';
import { lookupLimiter } from '@/server/rate-limits';
import { checkElevenLabs, checkOpenAi } from '@/server/tts';

// Tanı ucu: seslendirme sağlayıcılarının bağlantısını test eder (/test sayfası kullanır).
// Anahtarlar yalnız sunucuda; sağlayıcının hata gövdesi istemciye dönmez.

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  if (!takeAll(clientIp(req), [[lookupLimiter, 1]])) {
    return rateLimitedResponse(300);
  }

  const [elevenlabs, openai] = await Promise.all([checkElevenLabs(), checkOpenAi()]);

  return json({
    elevenlabs: { success: elevenlabs.success, message: elevenlabs.message, error: null },
    openai: { success: openai.success, message: openai.message, error: null },
  });
}
