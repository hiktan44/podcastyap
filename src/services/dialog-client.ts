// İSTEMCİ TARAFI: Bu dosyada hiçbir sağlayıcı API anahtarı YOK.
// Diyalog, kendi sunucumuzdaki /api/podcast/dialog ucunda üretilir; anahtarlar yalnız
// sunucudaki ortam değişkenlerinde durur (bkz. src/server/gemini.ts, src/server/chat-providers.ts).

export type DialogProvider = 'gemini' | 'openai' | 'grok' | 'deepseek';

export interface DialogOptions {
  targetDuration?: number;
  outputLanguage?: string;
}

/** Diyalog ucunun hatası; `loginRequired` oturumun bittiğini belirtir. */
export class DialogRequestError extends Error {
  constructor(message: string, readonly status: number, readonly loginRequired = false) {
    super(message);
  }
}

// Sunucudaki PODCAST_MAX_TEXT_CHARS varsayılanıyla aynı tutulmalı.
const MAX_TEXT_CHARS = 60_000;

/**
 * Seçilen model ile metinden podcast diyaloğu oluşturur (sunucu ucu üzerinden).
 * Hata durumunda istisna fırlatır; çağıran taraf kendi yedeğine geçer.
 */
export async function requestPodcastDialog(
  provider: DialogProvider,
  text: string,
  options: DialogOptions = {}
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
      provider,
      text: content,
      targetDuration: options.targetDuration,
      outputLanguage: options.outputLanguage,
    }),
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new DialogRequestError(data?.error || `Podcast diyaloğu oluşturulamadı (${response.status})`, response.status, Boolean(data?.loginRequired));
  }
  return typeof data?.script === 'string' ? data.script : '';
}
