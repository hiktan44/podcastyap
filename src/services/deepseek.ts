// İSTEMCİ TARAFI: Bu dosyada DeepSeek API anahtarı YOK.
// Diyalog, kendi sunucumuzdaki /api/podcast/dialog ucunda üretilir; anahtar yalnız
// sunucudaki DEEPSEEK_API_KEY ortam değişkeninde durur (bkz. src/server/chat-providers.ts).

import { DialogOptions, requestPodcastDialog } from './dialog-client';

/** DeepSeek seçeneğinin kullanılıp kullanılmayacağı (gizli olmayan açık/kapalı bayrağı). */
export function isDeepSeekEnabled(): boolean {
  return process.env.NEXT_PUBLIC_DEEPSEEK_ENABLED === 'true';
}

/**
 * DeepSeek ile podcast diyaloğu oluşturur (sunucu ucu üzerinden).
 * Hata durumunda istisna fırlatır.
 */
export async function generatePodcastDialog(inputText: string, options: DialogOptions = {}): Promise<string> {
  try {
    return await requestPodcastDialog('deepseek', inputText, options);
  } catch (error) {
    console.error('DeepSeek podcast diyaloğu oluşturulurken hata:', error);
    throw error;
  }
}
