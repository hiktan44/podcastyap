// İSTEMCİ TARAFI: Bu dosyada Gemini API anahtarı YOK.
// Diyalog, kendi sunucumuzdaki /api/podcast/dialog ucunda üretilir; anahtar yalnız
// sunucudaki GEMINI_API_KEY ortam değişkeninde durur (bkz. src/server/gemini.ts).

import { DialogOptions, requestPodcastDialog } from './dialog-client';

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
export async function generatePodcastDialog(text: string, options: DialogOptions): Promise<string> {
  return requestPodcastDialog('gemini', text, options);
}
