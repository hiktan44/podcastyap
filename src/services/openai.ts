// İSTEMCİ TARAFI: Bu dosyada OpenAI API anahtarı YOK.
// Diyalog, kendi sunucumuzdaki /api/podcast/dialog ucunda üretilir; anahtar yalnız
// sunucudaki OPENAI_API_KEY ortam değişkeninde durur (bkz. src/server/chat-providers.ts).

import { DialogOptions, requestPodcastDialog } from './dialog-client';

/**
 * OpenAI seçeneğinin (metin ve yedek seslendirme) kullanılıp kullanılmayacağı.
 * Gizli bilgi değildir; yalnız açık/kapalı bayrağıdır. Anahtarın kendisi sunucudadır.
 */
export function isOpenAIEnabled(): boolean {
  return process.env.NEXT_PUBLIC_OPENAI_ENABLED === 'true';
}

/**
 * Metin içeriğinden podcast diyaloğu oluşturur (sunucu ucu üzerinden).
 * Eski davranış korunur: hata durumunda istisna fırlatmaz, boş metin döner;
 * çağıran taraf boş sonuçta kendi yedeğine geçer.
 */
export async function generatePodcastDialog(text: string, options: DialogOptions): Promise<string> {
  try {
    return await requestPodcastDialog('openai', text, options);
  } catch (error) {
    console.error('OpenAI podcast diyaloğu oluşturulamadı:', error);
    return '';
  }
}
