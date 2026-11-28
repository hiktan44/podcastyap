// SUNUCU TARAFI: Gemini API anahtarı yalnız burada okunur.
// Bu dosya yalnız src/app/api/podcast/dialog/route.ts tarafından import edilir.
// GEMINI_API_KEY bir NEXT_PUBLIC_ değişkeni DEĞİLDİR; Next.js onu istemci paketine gömmez.

if (typeof window !== 'undefined') {
  throw new Error('src/server/gemini.ts yalnız sunucuda çalışır; istemci kodundan import etmeyin.');
}

const DEFAULT_MODEL = 'gemini-4-hydrogen';
const DEFAULT_API_URL = 'https://generativelanguage.googleapis.com/v1beta';
const REQUEST_TIMEOUT_MS = 90_000;

export class GeminiNotConfiguredError extends Error {}

export interface PodcastDialogInput {
  text: string;
  targetDuration: number;
  outputLanguage: string;
}

export function isGeminiConfigured(): boolean {
  return Boolean(process.env.GEMINI_API_KEY);
}

/**
 * Metinden "Erkek:" / "Kadın:" etiketli podcast diyaloğu üretir.
 * Kaynak metin çok kısaysa boş dize döner (eski istemci davranışıyla aynı).
 */
export async function generatePodcastDialog(input: PodcastDialogInput): Promise<string> {
  if (input.text.trim().length < 50) {
    return '';
  }

  const generated = await callGemini(buildPrompt(input));
  return containsErkekKadin(generated) ? generated : formatPodcastDialogue(generated);
}

function buildPrompt({ text, targetDuration, outputLanguage }: PodcastDialogInput): string {
  const languageInstruction = outputLanguage === 'tr'
    ? 'Diyalog Türkçe olmalı'
    : `Diyalog ${outputLanguage} dilinde olmalı`;

  return `
Aşağıdaki metni, ${targetDuration} dakika uzunluğunda bir podcast diyaloğuna dönüştür.

Sunucular:
1. Murat (Erkek): Tecrübeli bir podcast sunucusu. Konuları derinlemesine ele alır.
2. Elif (Kadın): Akıcı anlatımı olan, konuları basitleştirmeyi seven bir sunucu.

Format Kuralları:
1. Her konuşmacının cümlesi yeni bir satırda başlamalı
2. Erkek sunucu için "Erkek:", kadın sunucu için "Kadın:" prefixi kullan
3. TAMAMEN ${targetDuration} DAKİKA UZUNLUĞUNDA bir podcast olacak şekilde hazırla
4. ${languageInstruction}

İşlenecek metin:
${text}
  `;
}

async function callGemini(prompt: string): Promise<string> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new GeminiNotConfiguredError('GEMINI_API_KEY tanımlı değil');
  }

  const baseUrl = (process.env.GEMINI_API_URL || DEFAULT_API_URL).replace(/\/$/, '');
  const model = process.env.GEMINI_TEXT_MODEL || DEFAULT_MODEL;

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  let response: Response;
  try {
    response = await fetch(`${baseUrl}/models/${encodeURIComponent(model)}:generateContent`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        // Anahtar URL'de değil başlıkta: sunucu/proxy erişim kayıtlarına düşmez.
        'x-goog-api-key': apiKey,
      },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: {
          maxOutputTokens: 16384,
          thinkingConfig: { thinkingLevel: 'LOW' },
        },
      }),
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timeoutId);
  }

  if (!response.ok) {
    const body = await response.text().catch(() => '');
    // Ayrıntı yalnız sunucu kaydına gider; istemciye genel hata döner.
    throw new Error(`Gemini API hatası: ${response.status} ${body.slice(0, 500)}`);
  }

  const data = await response.json();
  const parts: Array<{ thought?: boolean; text?: string }> = data?.candidates?.[0]?.content?.parts ?? [];
  const text = parts
    .filter((p) => !p.thought && typeof p.text === 'string')
    .map((p) => p.text as string)
    .join('')
    .trim();

  if (!text) {
    throw new Error('Gemini API boş yanıt döndü');
  }
  return text;
}

function containsErkekKadin(text: string): boolean {
  return text.includes('Erkek:') && text.includes('Kadın:');
}

/**
 * Etiketsiz satırlara sırayla "Erkek:" / "Kadın:" ekler.
 */
function formatPodcastDialogue(text: string): string {
  const lines = text.split('\n');
  let result = '';
  let isErkek = true;

  result += 'Erkek: Merhaba değerli dinleyiciler, podcast yayınımıza hoş geldiniz.\n\n';
  result += 'Kadın: Bugün sizlerle çok önemli bir konuyu ele alacağız.\n\n';

  lines.forEach((line) => {
    if (!line.trim()) {
      result += '\n';
      return;
    }
    if (line.startsWith('Erkek:') || line.startsWith('Kadın:')) {
      result += line + '\n\n';
      isErkek = !line.startsWith('Erkek:');
    } else {
      result += `${isErkek ? 'Erkek' : 'Kadın'}: ${line.trim()}\n\n`;
      isErkek = !isErkek;
    }
  });

  if (lines.length < 10) {
    result += 'Erkek: Bizi dinlediğiniz için teşekkür ederiz.\n\n';
    result += 'Kadın: Bir sonraki bölümde tekrar görüşmek üzere!';
  }

  return result;
}
