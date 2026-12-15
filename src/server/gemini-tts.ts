// SUNUCU TARAFI: Gemini TTS ile podcast seslendirmesi (Murat ve Elif, her biri kendi sesiyle).
// Anahtar src/server/gemini-http.ts içinde, sunucudaki GEMINI_API_KEY'den okunur.
// Bu dosya yalnız src/app/api/tts/speech/route.ts tarafından import edilir.

import { postGemini } from './gemini-http';
import { concatWavs, GEMINI_PCM_FORMAT, isWav, parseWav, pcmToWav, type PodcastAudioRun } from '@/lib/wav';

if (typeof window !== 'undefined') {
  throw new Error('src/server/gemini-tts.ts yalnız sunucuda çalışır; istemci kodundan import etmeyin.');
}

const DEFAULT_TTS_MODEL = 'gemini-3.8-flash-tts';
const REQUEST_TIMEOUT_MS = 120_000;
const TOTAL_BUDGET_MS = 180_000;

export type GeminiSpeaker = 'male' | 'female';

export interface GeminiTurn {
  speaker: GeminiSpeaker;
  text: string;
}

export interface GeminiSpeechInput {
  turns: GeminiTurn[];
  maleVoice: string;
  femaleVoice: string;
}

/** Aynı anda Gemini'ye gönderilen en fazla tek konuşmacılı istek (bir parça içinde). */
const RUN_CONCURRENCY = 3;

/**
 * Konuşma sıralarını seslendirir; WAV (24 kHz, mono, 16 bit) döner.
 *
 * Gemini'nin iki konuşmacılı modu kullanılmaz: canlı denemede konuşmacı etiketleriyle gönderilen
 * diyalogda Elif'in satırları da erkek sesiyle okundu (ölçülen perde ~119 Hz; Kore tek başına
 * ~220 Hz), etiketsiz "Murat: / Elif:" metni ise 400 ile reddedildi. Bu yüzden art arda gelen
 * aynı konuşmacı satırları tek konuşmacılı istekle, o konuşmacının sesiyle okunur ve sesler
 * sırayla birleştirilir. Tek konuşmacılı modda seçilen ses ölçümle doğrulandı.
 */
export async function synthesizeGemini({ turns, maleVoice, femaleVoice }: GeminiSpeechInput): Promise<{ wav: Uint8Array; runs: PodcastAudioRun[] }> {
  const runs: GeminiTurn[][] = [];
  for (const turn of turns) {
    const last = runs[runs.length - 1];
    if (last && last[0].speaker === turn.speaker) last.push(turn);
    else runs.push([turn]);
  }

  const parts: Uint8Array[] = new Array(runs.length);
  let next = 0;
  const worker = async () => {
    while (next < runs.length) {
      const index = next++;
      const run = runs[index];
      parts[index] = await synthesizeSingleSpeaker(
        run.map((turn) => turn.text),
        run[0].speaker === 'male' ? maleVoice : femaleVoice,
      );
    }
  };
  await Promise.all(Array.from({ length: Math.min(RUN_CONCURRENCY, runs.length) }, worker));

  return {
    wav: parts.length === 1 ? parts[0] : concatWavs(parts),
    runs: parts.map((part, index) => ({ speaker: runs[index][0].speaker, bytes: parseWav(part).data.length })),
  };
}

/** Metinleri tek bir sesle okutur; WAV döner. */
async function synthesizeSingleSpeaker(texts: string[], voice: string): Promise<Uint8Array> {
  const model = process.env.GEMINI_TTS_MODEL || DEFAULT_TTS_MODEL;
  const data = await postGemini(
    'interactions',
    {
      model,
      input: [{ type: 'user_input', content: texts.map((text) => ({ type: 'text', text })) }],
      response_format: { type: 'audio' },
      generation_config: { speech_config: [{ voice }] },
    },
    // Bir podcast onlarca kısa istekle seslendirilir; dakikalık istek sınırına takılınca Gemini "şu kadar
    // saniye sonra dene" der. Bu bekleme kısa ise (≤30 sn) podcast'i yarıda kesmek yerine beklenir.
    { timeoutMs: REQUEST_TIMEOUT_MS, budgetMs: TOTAL_BUDGET_MS, label: 'gemini-tts', maxRetryDelayMs: 30_000 },
  );

  const audio = findAudio(data);
  if (!audio) {
    throw new Error('Gemini TTS ses döndürmedi');
  }

  const bytes = Uint8Array.from(Buffer.from(audio.data, 'base64'));
  if (bytes.length === 0) {
    throw new Error('Gemini TTS boş ses döndürdü');
  }
  if (isWav(bytes)) {
    return bytes;
  }
  // Başlıksız ham PCM (audio/l16) geldiyse WAV başlığı ekle.
  const rate = /rate=(\d+)/i.exec(audio.mimeType ?? '');
  return pcmToWav(bytes, { ...GEMINI_PCM_FORMAT, sampleRate: rate ? Number(rate[1]) : GEMINI_PCM_FORMAT.sampleRate });
}

interface AudioPart {
  data: string;
  mimeType?: string;
}

/**
 * Yanıttaki base64 ses verisini bulur. Interactions API sesi `steps[].content[].data` içinde döner;
 * SDK'ların `output_audio` / `outputs[]` biçimleri de kabul edilir.
 */
function findAudio(response: unknown): AudioPart | undefined {
  if (!response || typeof response !== 'object') {
    return undefined;
  }
  const root = response as Record<string, unknown>;
  const candidates: unknown[] = [root.output_audio];
  for (const step of asArray(root.steps)) {
    candidates.push(...asArray((step as Record<string, unknown> | null)?.content));
  }
  candidates.push(...asArray(root.outputs));

  for (const item of candidates) {
    if (!item || typeof item !== 'object') continue;
    const part = item as Record<string, unknown>;
    const mimeType = typeof part.mime_type === 'string' ? part.mime_type
      : typeof part.mimeType === 'string' ? part.mimeType
      : undefined;
    const isAudio = item === root.output_audio || part.type === 'audio' || (mimeType?.startsWith('audio/') ?? false);
    if (isAudio && typeof part.data === 'string' && part.data.length > 0) {
      return { data: part.data, mimeType };
    }
  }
  return undefined;
}

function asArray(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}
