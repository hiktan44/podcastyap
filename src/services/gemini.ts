// İSTEMCİ TARAFI: Bu dosyada Gemini API anahtarı YOK.
// Diyalog, kendi sunucumuzdaki /api/podcast/dialog ucunda üretilir; anahtar yalnız
// sunucudaki GEMINI_API_KEY ortam değişkeninde durur (bkz. src/server/gemini.ts).

// Sunucudaki PODCAST_MAX_TEXT_CHARS varsayılanıyla aynı tutulmalı.
const MAX_TEXT_CHARS = 60_000;

/**
 * Gemini seçeneğinin arayüzde/varsayılan sırada kullanılıp kullanılmayacağı.
 * Gizli bilgi değildir; yalnız açık/kapalı bayrağıdır. Anahtarın kendisi sunucudadır.
 */
export function isGeminiEnabled(): boolean {
  return process.env.NEXT_PUBLIC_GEMINI_ENABLED === 'true';
}

/**
 * Metin içeriğinden podcast diyaloğu oluşturur (sunucu ucu üzerinden).
 * Hata durumunda istisna fırlatır; çağıran taraf kendi yedeğine geçer.
 */
export async function generatePodcastDialog(
  text: string,
  options: { targetDuration?: number; outputLanguage?: string }
): Promise<string> {
  let content = text ?? '';
  if (content.length > MAX_TEXT_CHARS) {
    console.warn(`Metin ${MAX_TEXT_CHARS} karaktere kısaltılarak gönderiliyor (${content.length}).`);
    content = content.slice(0, MAX_TEXT_CHARS);
  }

  const response = await fetch('/api/podcast/dialog', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      text: content,
      targetDuration: options.targetDuration,
      outputLanguage: options.outputLanguage,
    }),
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data?.error || `Podcast diyaloğu oluşturulamadı (${response.status})`);
  }
  return typeof data?.script === 'string' ? data.script : '';
}
