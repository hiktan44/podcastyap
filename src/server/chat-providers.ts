// SUNUCU TARAFI: OpenAI, Grok ve DeepSeek ile podcast diyaloğu üretimi.
// Üçü de OpenAI uyumlu /chat/completions arayüzünü kullanır. Anahtarlar yalnız burada,
// NEXT_PUBLIC_ öneki OLMAYAN ortam değişkenlerinden okunur; Next.js onları istemci paketine gömmez.
// Bu dosya yalnız src/app/api/podcast/dialog/route.ts tarafından import edilir.

import { fetchWithTimeout } from './guard';

if (typeof window !== 'undefined') {
  throw new Error('src/server/chat-providers.ts yalnız sunucuda çalışır; istemci kodundan import etmeyin.');
}

export const CHAT_PROVIDERS = ['openai', 'grok', 'deepseek'] as const;
export type ChatProvider = (typeof CHAT_PROVIDERS)[number];

const REQUEST_TIMEOUT_MS = 90_000;

export class ChatProviderNotConfiguredError extends Error {}

export interface ChatDialogInput {
  text: string;
  targetDuration: number;
  outputLanguage: string;
}

interface ProviderConfig {
  apiKey: string | undefined;
  baseUrl: string;
  model: string;
}

// Değişkenler tek tek ve sabit adla okunur (process.env[degisken] yerine) ki derleyici
// hangi değişkenin nerede kullanıldığını açıkça görsün.
function getConfig(provider: ChatProvider): ProviderConfig {
  switch (provider) {
    case 'openai':
      return {
        apiKey: process.env.OPENAI_API_KEY,
        baseUrl: process.env.OPENAI_API_URL || 'https://api.openai.com/v1',
        model: process.env.OPENAI_TEXT_MODEL || 'gpt-3.5-turbo',
      };
    case 'grok':
      return {
        apiKey: process.env.GROK_API_KEY,
        baseUrl: process.env.GROK_API_URL || 'https://api.x.ai/v1',
        model: process.env.GROK_TEXT_MODEL || 'grok-3',
      };
    case 'deepseek':
      return {
        apiKey: process.env.DEEPSEEK_API_KEY,
        baseUrl: process.env.DEEPSEEK_API_URL || 'https://api.deepseek.com/v1',
        model: process.env.DEEPSEEK_TEXT_MODEL || 'deepseek-chat',
      };
  }
}

export function isChatProviderConfigured(provider: ChatProvider): boolean {
  return Boolean(getConfig(provider).apiKey);
}

type ChatMessage = { role: 'system' | 'user'; content: string };

// İstemler eskiden tarayıcıdaki servis dosyalarında kuruluyordu; metinleri aynen taşındı.
function buildMessages(provider: ChatProvider, { text, targetDuration, outputLanguage }: ChatDialogInput): ChatMessage[] {
  if (provider === 'openai') {
    const languageInstructions = outputLanguage === 'tr'
      ? 'Diyalog Türkçe olmalı'
      : `Diyalog ${outputLanguage} dilinde olmalı`;

    return [
      { role: 'system', content: 'Sen bir podcast diyaloğu oluşturan yardımcısın.' },
      {
        role: 'user',
        content: `
Aşağıdaki metni, ${targetDuration} dakika uzunluğunda bir podcast diyaloğuna dönüştür.
Bir erkek ve bir kadın sunucu arasında geçen diyalog olarak düzenle.

Sunucular:
1. Murat (Erkek): Tecrübeli bir podcast sunucusu. Konuları derinlemesine ele alır, analitik düşünür.
2. Elif (Kadın): Akıcı anlatımı olan, konuları basitleştirmeyi seven bir sunucu.

Kurallar:
1. Her konuşmacının cümlesi yeni bir satırda başlamalı
2. Erkek sunucu için "Erkek:", kadın sunucu için "Kadın:" prefixi kullan
3. TAMAMEN ${targetDuration} DAKİKA UZUNLUĞUNDA bir podcast olacak şekilde hazırla (yaklaşık ${targetDuration * 150} kelime)
4. Diyalog doğal ve akıcı olmalı
5. Teknik terimleri gerektiğinde açıkla
6. Konuyu derinlemesine ele al ama anlaşılır kal
7. ${languageInstructions}
8. Sunucular arasında dengeli bir diyalog olsun
9. Her bölüm başında sunucular kendilerini tanıtsın

İşlenecek metin:
${text}
    `,
      },
    ];
  }

  // Grok ve DeepSeek aynı istemi kullanıyordu.
  return [
    {
      role: 'system',
      content: 'Sen bir podcast içeriği oluşturma asistanısın. Verilen içerikten yola çıkarak, bir erkek ve bir kadın sunucu arasında geçen podcast diyaloğu oluşturursun.',
    },
    {
      role: 'user',
      content: `Aşağıdaki içeriği kullanarak bir podcast diyaloğu oluştur.

İçerik: ${text}

Lütfen aşağıdaki talimatlara uyarak oluştur:
1. Yaklaşık ${targetDuration} dakikalık bir podcast olacak şekilde tasarla.
2. "Erkek:" ve "Kadın:" ön ekleriyle başlayan konuşma satırları şeklinde yazılmalı.
3. Doğal, sohbet tarzında bir diyalog olmalı.
4. İçeriği didaktik olmayan, sohbet havasında, ilgi çekici bir şekilde sunmalı.
5. Konuşma dilini ${outputLanguage === 'en' ? 'İngilizce' : 'Türkçe'} olarak kullan.
6. Her konuşmacı paragraflar halinde konuşmalı, tek cümleler olmamalı.
7. Sadece diyalog içeriğini oluştur, başka açıklama ekleme.`,
    },
  ];
}

/**
 * Seçilen sağlayıcıyla "Erkek:" / "Kadın:" etiketli podcast diyaloğu üretir.
 * Model ve istem sunucuda belirlenir; istemci yalnız metni, süreyi ve dili gönderir.
 */
export async function generateChatPodcastDialog(provider: ChatProvider, input: ChatDialogInput): Promise<string> {
  const { apiKey, baseUrl, model } = getConfig(provider);
  if (!apiKey) {
    throw new ChatProviderNotConfiguredError(`${provider} için API anahtarı tanımlı değil`);
  }

  const response = await fetchWithTimeout(
    `${baseUrl.replace(/\/$/, '')}/chat/completions`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        messages: buildMessages(provider, input),
        temperature: 0.7,
        max_tokens: 4000,
      }),
    },
    REQUEST_TIMEOUT_MS,
  );

  if (!response.ok) {
    const body = await response.text().catch(() => '');
    // Ayrıntı yalnız sunucu kaydına gider; istemciye genel hata döner.
    throw new Error(`${provider} API hatası: ${response.status} ${body.slice(0, 500)}`);
  }

  const data = await response.json();
  const content = data?.choices?.[0]?.message?.content;
  if (typeof content !== 'string' || !content.trim()) {
    throw new Error(`${provider} API boş yanıt döndü`);
  }
  return content.trim();
}
