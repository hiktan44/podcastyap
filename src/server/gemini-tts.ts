// SUNUCU TARAFI: Gemini TTS ile podcast seslendirmesi (iki konuşmacı: Murat ve Elif).
// Anahtar src/server/gemini-http.ts içinde, sunucudaki GEMINI_API_KEY'den okunur.
// Bu dosya yalnız src/app/api/tts/speech/route.ts tarafından import edilir.

import { postGemini } from './gemini-http';
import { GEMINI_PCM_FORMAT, isWav, pcmToWav } from '@/lib/wav';

if (typeof window !== 'undefined') {
  throw new Error('src/server/gemini-tts.ts yalnız sunucuda çalışır; istemci kodundan import etmeyin.');
}

const DEFAULT_TTS_MODEL = 'gemini-3.8-flash-tts';
const REQUEST_TIMEOUT_MS = 120_000;
const TOTAL_BUDGET_MS = 180_000;

// Senaryodaki sunucu adları (bkz. src/server/gemini.ts istemi). Modele hangi satırı kimin söylediğini bildirir.
const SPEAKER_NAMES = { male: 'Murat', female: 'Elif' } as const;

export type GeminiSpeaker = keyof typeof SPEAKER_NAMES;

export interface GeminiTurn {
  speaker: GeminiSpeaker;
  text: string;
}

export interface GeminiSpeechInput {
  turns: GeminiTurn[];
  maleVoice: string;
  femaleVoice: string;
}

/** Konuşma sıralarını seslendirir; WAV (24 kHz, mono, 16 bit) döner. */
export async function synthesizeGemini({ turns, maleVoice, femaleVoice }: GeminiSpeechInput): Promise<Uint8Array> {
  const model = process.env.GEMINI_TTS_MODEL || DEFAULT_TTS_MODEL;
  const singleSpeaker = new Set(turns.map((turn) => turn.speaker)).size === 1;
  const voiceOf = (speaker: GeminiSpeaker) => (speaker === 'male' ? maleVoice : femaleVoice);

  // İki konuşmacıda her satır "Murat: …" / "Elif: …" diye adlandırılır: speech_config'teki
  // `speaker` adı metindeki adla eşleşmelidir. Adlar yalnız ek bilgi (annotation) olarak
  // verildiğinde model eşleştirmeyi yapmadı ve iki satırı da aynı (erkek) sesle okudu.
  const content = singleSpeaker
    ? turns.map((turn) => ({ type: 'text', text: turn.text }))
    : [{
        type: 'text',
        text: turns.map((turn) => `${SPEAKER_NAMES[turn.speaker]}: ${turn.text}`).join('\n'),
      }];

  const speechConfig = singleSpeaker
    ? [{ voice: voiceOf(turns[0].speaker) }]
    : {
        speakers: [
          { speaker: SPEAKER_NAMES.male, voice: maleVoice },
          { speaker: SPEAKER_NAMES.female, voice: femaleVoice },
        ],
      };

  const data = await postGemini(
    'interactions',
    {
      model,
      input: [{ type: 'user_input', content }],
      response_format: { type: 'audio' },
      generation_config: { speech_config: speechConfig },
    },
    { timeoutMs: REQUEST_TIMEOUT_MS, budgetMs: TOTAL_BUDGET_MS, label: 'gemini-tts' },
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
