import { NextRequest } from 'next/server';
import { clientIp, isSameOrigin, json, rateLimitedResponse, takeAll } from '@/server/guard';
import { lookupLimiter } from '@/server/rate-limits';
import { isElevenLabsConfigured, listElevenLabsVoices, TtsNotConfiguredError } from '@/server/tts';

// Seslendirme için kullanılabilir sesleri döner. Anahtar yalnız sunucuda (ELEVENLABS_API_KEY).
// Yanıt daraltılmıştır: id, ad, cinsiyet, açıklama, önizleme adresi.
// POST kullanılır çünkü tarayıcı aynı kökenli GET isteklerinde Origin başlığı göndermez.

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  if (!isSameOrigin(req)) {
    return json({ error: 'İzin verilmeyen kaynak.' }, 403);
  }
  if (!isElevenLabsConfigured()) {
    return json({ error: 'Seslendirme şu an kullanılamıyor.' }, 503);
  }
  if (!takeAll(clientIp(req), [[lookupLimiter, 1]])) {
    return rateLimitedResponse(300);
  }

  try {
    const voices = await listElevenLabsVoices();
    return json({ voices });
  } catch (error) {
    if (error instanceof TtsNotConfiguredError) {
      return json({ error: 'Seslendirme şu an kullanılamıyor.' }, 503);
    }
    console.error('[api/tts/voices] hata:', error);
    return json({ error: 'Ses listesi şu an alınamadı.' }, 502);
  }
}
