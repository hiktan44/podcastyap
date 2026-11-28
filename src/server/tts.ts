// SUNUCU TARAFI: Seslendirme (ElevenLabs, yedek olarak OpenAI TTS).
// Anahtarlar yalnız burada, NEXT_PUBLIC_ öneki OLMAYAN ortam değişkenlerinden okunur.
// Bu dosya yalnız src/app/api/... route dosyaları tarafından import edilir.

import { fetchWithTimeout } from './guard';

if (typeof window !== 'undefined') {
  throw new Error('src/server/tts.ts yalnız sunucuda çalışır; istemci kodundan import etmeyin.');
}

const REQUEST_TIMEOUT_MS = 60_000;
const LOOKUP_TIMEOUT_MS = 15_000;
const VOICES_CACHE_MS = 10 * 60 * 1000;

/** ElevenLabs tek istekte kabul ettiği üst sınır; istemci 4800'de böler. */
export const ELEVENLABS_MAX_CHARS = 5000;
/** OpenAI TTS tek istekte kabul ettiği üst sınır; istemci 4000'de böler. */
export const OPENAI_TTS_MAX_CHARS = 4096;

export class TtsNotConfiguredError extends Error {}

export interface VoiceSummary {
  id: string;
  name: string;
  gender: string;
  description: string;
  preview: string | null;
}

interface ElevenLabsVoice {
  voice_id?: string;
  name?: string;
  labels?: { gender?: string; description?: string };
  preview_url?: string;
}

function elevenLabsConfig() {
  return {
    apiKey: process.env.ELEVENLABS_API_KEY,
    baseUrl: (process.env.ELEVENLABS_API_URL || 'https://api.elevenlabs.io/v1').replace(/\/$/, ''),
    model: process.env.ELEVENLABS_TTS_MODEL || 'eleven_multilingual_v2',
  };
}

function openAiConfig() {
  return {
    apiKey: process.env.OPENAI_API_KEY,
    baseUrl: (process.env.OPENAI_API_URL || 'https://api.openai.com/v1').replace(/\/$/, ''),
    model: process.env.OPENAI_TTS_MODEL || 'tts-1',
  };
}

export function isElevenLabsConfigured(): boolean {
  return Boolean(elevenLabsConfig().apiKey);
}

export function isOpenAiTtsConfigured(): boolean {
  return Boolean(openAiConfig().apiKey);
}

async function upstreamError(label: string, response: Response): Promise<Error> {
  const body = await response.text().catch(() => '');
  // Ayrıntı yalnız sunucu kaydına gider; istemciye genel hata döner.
  return new Error(`${label}: ${response.status} ${body.slice(0, 300)}`);
}

let voicesCache: { at: number; voices: VoiceSummary[] } | null = null;

/** ElevenLabs ses listesini daraltılmış biçimde döner (10 dakika önbellekli). */
export async function listElevenLabsVoices(): Promise<VoiceSummary[]> {
  if (voicesCache && Date.now() - voicesCache.at < VOICES_CACHE_MS) {
    return voicesCache.voices;
  }

  const { apiKey, baseUrl } = elevenLabsConfig();
  if (!apiKey) {
    throw new TtsNotConfiguredError('ELEVENLABS_API_KEY tanımlı değil');
  }

  const response = await fetchWithTimeout(
    `${baseUrl}/voices`,
    { method: 'GET', headers: { Accept: 'application/json', 'xi-api-key': apiKey } },
    LOOKUP_TIMEOUT_MS,
  );
  if (!response.ok) {
    throw await upstreamError('ElevenLabs ses listesi hatası', response);
  }

  const data = await response.json();
  if (!Array.isArray(data?.voices)) {
    throw new Error('ElevenLabs ses listesi geçersiz veri döndürdü');
  }

  const voices: VoiceSummary[] = (data.voices as ElevenLabsVoice[])
    .filter((v) => typeof v.voice_id === 'string')
    .map((v) => ({
      id: v.voice_id as string,
      name: v.name || (v.voice_id as string),
      gender: v.labels?.gender === 'male' ? 'Erkek' : v.labels?.gender === 'female' ? 'Kadın' : 'Diğer',
      description: v.labels?.description || v.name || '',
      preview: v.preview_url || null,
    }));

  voicesCache = { at: Date.now(), voices };
  return voices;
}

export interface ElevenLabsSpeechInput {
  voiceId: string;
  text: string;
  speed?: number;
  style?: number;
}

export async function synthesizeElevenLabs({ voiceId, text, speed, style }: ElevenLabsSpeechInput): Promise<ArrayBuffer> {
  const { apiKey, baseUrl, model } = elevenLabsConfig();
  if (!apiKey) {
    throw new TtsNotConfiguredError('ELEVENLABS_API_KEY tanımlı değil');
  }

  const response = await fetchWithTimeout(
    `${baseUrl}/text-to-speech/${encodeURIComponent(voiceId)}`,
    {
      method: 'POST',
      headers: {
        Accept: 'audio/mpeg',
        'Content-Type': 'application/json',
        'xi-api-key': apiKey,
      },
      body: JSON.stringify({
        text,
        model_id: model,
        voice_settings: {
          stability: 0.75,
          similarity_boost: 0.75,
          ...(style !== undefined ? { style } : {}),
          ...(speed !== undefined ? { speed } : {}),
        },
      }),
    },
    REQUEST_TIMEOUT_MS,
  );
  if (!response.ok) {
    throw await upstreamError('ElevenLabs seslendirme hatası', response);
  }
  return response.arrayBuffer();
}

export type OpenAiVoiceRole = 'male' | 'female';

// Eski istemci kodundaki eşleme: erkek sunucu "alloy", kadın sunucu "nova".
const OPENAI_VOICES: Record<OpenAiVoiceRole, string> = { male: 'alloy', female: 'nova' };

export interface OpenAiSpeechInput {
  role: OpenAiVoiceRole;
  text: string;
  speed?: number;
}

export async function synthesizeOpenAi({ role, text, speed }: OpenAiSpeechInput): Promise<ArrayBuffer> {
  const { apiKey, baseUrl, model } = openAiConfig();
  if (!apiKey) {
    throw new TtsNotConfiguredError('OPENAI_API_KEY tanımlı değil');
  }

  const response = await fetchWithTimeout(
    `${baseUrl}/audio/speech`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        input: text,
        voice: OPENAI_VOICES[role],
        response_format: 'mp3',
        ...(speed !== undefined ? { speed } : {}),
      }),
    },
    REQUEST_TIMEOUT_MS,
  );
  if (!response.ok) {
    throw await upstreamError('OpenAI seslendirme hatası', response);
  }
  return response.arrayBuffer();
}

export interface ProviderCheck {
  success: boolean;
  message: string;
}

/** Tanı sayfası için: anahtar tanımlı mı ve sağlayıcıya erişilebiliyor mu. Sağlayıcı yanıtını döndürmez. */
export async function checkElevenLabs(): Promise<ProviderCheck & { voices?: VoiceSummary[] }> {
  if (!isElevenLabsConfigured()) {
    return { success: false, message: 'ElevenLabs API anahtarı sunucuda tanımlı değil' };
  }
  try {
    const voices = await listElevenLabsVoices();
    return { success: true, message: `ElevenLabs API bağlantısı başarılı! ${voices.length} ses bulundu.`, voices };
  } catch (error) {
    console.error('[tts] ElevenLabs bağlantı kontrolü başarısız:', error);
    return { success: false, message: 'ElevenLabs API bağlantısı kurulamadı' };
  }
}

export async function checkOpenAi(): Promise<ProviderCheck> {
  const { apiKey, baseUrl } = openAiConfig();
  if (!apiKey) {
    return { success: false, message: 'OpenAI API anahtarı sunucuda tanımlı değil' };
  }
  try {
    const response = await fetchWithTimeout(
      `${baseUrl}/models`,
      { method: 'GET', headers: { Authorization: `Bearer ${apiKey}` } },
      LOOKUP_TIMEOUT_MS,
    );
    if (!response.ok) {
      throw await upstreamError('OpenAI bağlantı hatası', response);
    }
    return { success: true, message: 'OpenAI API bağlantısı başarılı' };
  } catch (error) {
    console.error('[tts] OpenAI bağlantı kontrolü başarısız:', error);
    return { success: false, message: 'OpenAI API bağlantısı kurulamadı' };
  }
}
