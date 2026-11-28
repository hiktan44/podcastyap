// İSTEMCİ TARAFI: Bu dosyada Grok API anahtarı YOK.
// Diyalog, kendi sunucumuzdaki /api/podcast/dialog ucunda üretilir; anahtar yalnız
// sunucudaki GROK_API_KEY ortam değişkeninde durur (bkz. src/server/chat-providers.ts).

import { DialogOptions, requestPodcastDialog } from './dialog-client';

/** Grok seçeneğinin kullanılıp kullanılmayacağı (gizli olmayan açık/kapalı bayrağı). */
export function isGrokEnabled(): boolean {
  return process.env.NEXT_PUBLIC_GROK_ENABLED === 'true';
}

/**
 * Grok ile podcast diyaloğu oluşturur (sunucu ucu üzerinden).
 * Hata durumunda istisna fırlatır.
 */
export async function generatePodcastDialog(inputText: string, options: DialogOptions = {}): Promise<string> {
  try {
    return await requestPodcastDialog('grok', inputText, options);
  } catch (error) {
    console.error('Grok podcast diyaloğu oluşturulurken hata:', error);
    throw error;
  }
}
