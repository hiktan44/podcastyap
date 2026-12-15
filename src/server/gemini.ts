// SUNUCU TARAFI: Gemini API anahtarı yalnız burada okunur.
// Bu dosya yalnız src/app/api/podcast/dialog/route.ts tarafından import edilir.
// GEMINI_API_KEY bir NEXT_PUBLIC_ değişkeni DEĞİLDİR; Next.js onu istemci paketine gömmez.

if (typeof window !== 'undefined') {
  throw new Error('src/server/gemini.ts yalnız sunucuda çalışır; istemci kodundan import etmeyin.');
}

import { postGemini } from './gemini-http';

export { GeminiNotConfiguredError, isGeminiConfigured } from './gemini-http';

const DEFAULT_MODEL = 'gemini-4-hydrogen';
// Uzun podcastlerde (30-60 dk) senaryo üretimi birkaç dakika sürebilir.
const REQUEST_TIMEOUT_MS = 240_000;
const TOTAL_BUDGET_MS = 280_000;
const URL_READ_TIMEOUT_MS = 60_000;

export interface PodcastDialogInput {
  text: string;
  targetDuration: number;
  outputLanguage: string;
}

/**
 * Metinden "Erkek:" / "Kadın:" etiketli podcast diyaloğu üretir.
 * Kaynak metin çok kısaysa boş dize döner (eski istemci davranışıyla aynı).
 */
export async function generatePodcastDialog(input: PodcastDialogInput): Promise<string> {
  if (input.text.trim().length < 50) {
    return '';
  }

  // Sınır, düşünme + çıktı belirteçlerinin toplamıdır: dakika başına ~1.300 belirteç pay bırakılır
  // (Türkçe bir dakikalık konuşma ~500-700 belirteç), en az 16 bin, en çok modelin 65.536 sınırı.
  const maxOutputTokens = Math.min(65_536, Math.max(16_384, input.targetDuration * 1_300));
  const generated = await callGemini(buildPrompt(input), maxOutputTokens);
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

async function callGemini(prompt: string, maxOutputTokens: number): Promise<string> {
  const model = process.env.GEMINI_TEXT_MODEL || DEFAULT_MODEL;
  const data = await postGemini(
    `models/${encodeURIComponent(model)}:generateContent`,
    {
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: {
        maxOutputTokens,
        thinkingConfig: { thinkingLevel: 'LOW' },
      },
    },
    { timeoutMs: REQUEST_TIMEOUT_MS, budgetMs: TOTAL_BUDGET_MS, label: 'gemini' },
  ) as { candidates?: Array<{ content?: { parts?: Array<{ thought?: boolean; text?: string }> } }> };

  const parts = data?.candidates?.[0]?.content?.parts ?? [];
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

/**
 * İçeriğini JavaScript ile yükleyen (düz HTML'inde metin olmayan) bir sayfayı Gemini'nin URL bağlamı
 * aracıyla okur ve sayfadaki bilgiyi düz metin olarak döner. Okunamazsa null döner (çağıran kendi
 * hata mesajını gösterir). Yalnız herkese açık sayfalar okunabilir; adres Google tarafından çekilir.
 */
export async function readWebPageWithGemini(url: string): Promise<string | null> {
  const model = process.env.GEMINI_TEXT_MODEL || DEFAULT_MODEL;
  let data: unknown;
  try {
    data = await postGemini(
      'interactions',
      {
        model,
        input:
          `Şu web sayfasını oku: ${url}\n\n` +
          'Sayfadaki bilgileri (başlıklar, ürün ve hizmet açıklamaları, özellikler, fiyatlar, sık sorulan sorular, ' +
          'yazı metinleri) eksiksiz biçimde, sayfanın kendi dilinde ve düz metin olarak aktar. Yorum katma, ' +
          'sayfada olmayan hiçbir bilgi ekleme, biçimlendirme işareti kullanma. Sayfaya erişemezsen ya da sayfa boşsa ' +
          'yalnızca ERISILEMEDI yaz.',
        tools: [{ type: 'url_context' }],
        generation_config: { thinking_level: 'low' },
      },
      { timeoutMs: URL_READ_TIMEOUT_MS, budgetMs: URL_READ_TIMEOUT_MS, label: 'gemini-url' },
    );
  } catch (error) {
    console.warn(`[gemini-url] sayfa okunamadı: ${error instanceof Error ? error.message.slice(0, 200) : error}`);
    return null;
  }

  const root = (data ?? {}) as { steps?: unknown; output_text?: unknown };
  const steps = Array.isArray(root.steps) ? (root.steps as Array<Record<string, unknown>>) : [];

  // Araç, adresi çekemediyse model uydurmasın: çekim sonucu adımlarında başarılı bir durum aranır.
  const statuses = steps
    .filter((step) => typeof step?.type === 'string' && (step.type as string).includes('url_context'))
    .flatMap((step) => [...JSON.stringify(step).matchAll(/"status"\s*:\s*"([^"]+)"/g)].map((m) => m[1].toLowerCase()));
  if (statuses.length > 0 && !statuses.some((status) => /success|ok|complete|done/.test(status))) {
    return null;
  }

  let text = steps
    .filter((step) => step?.type === 'model_output')
    .flatMap((step) => (Array.isArray(step.content) ? (step.content as Array<Record<string, unknown>>) : []))
    .filter((part) => part?.type === 'text' && typeof part.text === 'string')
    .map((part) => part.text as string)
    .join('\n')
    .trim();
  if (!text && typeof root.output_text === 'string') text = root.output_text.trim();

  if (text.length < 200 || /ERISILEMEDI/i.test(text.slice(0, 200))) {
    return null;
  }
  return text;
}
