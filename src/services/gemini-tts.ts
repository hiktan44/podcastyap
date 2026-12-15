// İSTEMCİ TARAFI: Gemini TTS ile podcast seslendirmesi. Bu dosyada hiçbir API anahtarı YOK.
// Seslendirme kendi sunucumuzdaki /api/tts/speech ucunda yapılır; anahtar yalnız sunucudaki
// GEMINI_API_KEY'dedir (bkz. src/server/gemini-tts.ts).

import {
  DEFAULT_GEMINI_FEMALE_VOICE,
  DEFAULT_GEMINI_MALE_VOICE,
  GEMINI_TTS_MAX_TURNS,
  GEMINI_VOICES,
  isGeminiVoice,
} from '@/lib/gemini-voices';
import { concatWavs, parseWav, type PodcastAudioRun } from '@/lib/wav';
import { splitTextIntoChunks } from './tts-client';

/** Bir isteğe konan en fazla karakter (sunucu sınırı 2500; konuşma parçalarına pay bırakılır). */
const CHUNK_CHARS = 2000;
/** Aynı anda gönderilen en fazla istek. */
const CONCURRENCY = 2;

export type Speaker = 'male' | 'female';

export interface DialogTurn {
  speaker: Speaker;
  text: string;
}

/**
 * Gemini seslendirmesi açık mı. Gizli bilgi değildir; yalnız açık/kapalı bayrağıdır.
 * NEXT_PUBLIC_GEMINI_TTS_ENABLED tanımlı değilse Gemini metin bayrağını izler.
 */
export function isGeminiTtsEnabled(): boolean {
  const flag = process.env.NEXT_PUBLIC_GEMINI_TTS_ENABLED;
  if (flag !== undefined && flag !== '') {
    return flag === 'true';
  }
  return process.env.NEXT_PUBLIC_GEMINI_ENABLED === 'true';
}

/** Ses seçim sayfası için Gemini sesleri (sayfanın beklediği biçimde). */
export function getGeminiVoices() {
  return GEMINI_VOICES.map((voice) => ({
    id: voice.id,
    name: voice.name,
    gender: voice.gender,
    preview: null,
    description: voice.description,
  }));
}

const LABEL_RE = /^\s*\**\s*(erkek|kad[ıi]n)\s*\**\s*:\s*\**\s*/i;

/** "Erkek:" / "Kadın:" etiketli senaryoyu konuşma sıralarına ayırır. Etiketsiz satır önceki konuşmacıya eklenir. */
export function parseDialogTurns(script: string): DialogTurn[] {
  const turns: DialogTurn[] = [];
  for (const rawLine of script.split('\n')) {
    const line = rawLine.trim();
    if (!line) continue;

    const match = LABEL_RE.exec(line);
    if (match) {
      const speaker: Speaker = match[1].toLowerCase() === 'erkek' ? 'male' : 'female';
      const text = line.slice(match[0].length).trim();
      if (text) turns.push({ speaker, text });
      continue;
    }

    const previous = turns[turns.length - 1];
    if (previous) {
      previous.text += ` ${line}`;
    } else {
      turns.push({ speaker: 'male', text: line });
    }
  }
  return turns;
}

/** Konuşma sıralarını sıra bozulmadan, her biri en fazla `maxChars` karakterlik parçalara böler. */
export function chunkTurns(turns: DialogTurn[], maxChars = CHUNK_CHARS, maxTurns = GEMINI_TTS_MAX_TURNS): DialogTurn[][] {
  const chunks: DialogTurn[][] = [];
  let current: DialogTurn[] = [];
  let size = 0;

  const flush = () => {
    if (current.length > 0) chunks.push(current);
    current = [];
    size = 0;
  };

  for (const turn of turns) {
    // Tek başına sınırı aşan konuşma cümle cümle bölünür.
    const pieces = turn.text.length > maxChars ? splitTextIntoChunks(turn.text, maxChars) : [turn.text];
    for (const piece of pieces) {
      if (!piece.trim()) continue;
      if (size + piece.length > maxChars || current.length >= maxTurns) flush();
      current.push({ speaker: turn.speaker, text: piece });
      size += piece.length;
    }
  }
  flush();
  return chunks;
}

/** Kullanıcıya gösterilecek seslendirme hatası; `loginRequired` oturumun bittiğini belirtir. */
export class SpeechRequestError extends Error {
  constructor(message: string, readonly status: number, readonly loginRequired = false) {
    super(message);
  }
}

const RETRYABLE_SPEECH_STATUSES = new Set([429, 502, 503, 504]);
const MAX_SPEECH_ATTEMPTS = 3;
/** Sunucu bundan uzun beklemeyi isterse (ör. günlük kota doldu) tekrar denenmez. */
const MAX_SPEECH_WAIT_SECONDS = 45;

async function requestGeminiSpeechOnce(turns: DialogTurn[], maleVoice: string, femaleVoice: string): Promise<{ wav: Uint8Array; runs: PodcastAudioRun[] }> {
  const response = await fetch('/api/tts/speech', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ provider: 'gemini', turns, maleVoice, femaleVoice }),
  });
  if (!response.ok) {
    const data = await response.json().catch(() => ({}));
    const error = new SpeechRequestError(data?.error || `Seslendirme hatası: ${response.status}`, response.status, Boolean(data?.loginRequired));
    const retryAfter = Number(response.headers.get('Retry-After'));
    (error as SpeechRequestError & { retryAfter?: number }).retryAfter = Number.isFinite(retryAfter) ? retryAfter : undefined;
    throw error;
  }
  const wav = new Uint8Array(await response.arrayBuffer());
  const header = response.headers.get('X-Podcast-Audio-Runs');
  const runs: PodcastAudioRun[] = header ? JSON.parse(header) : [];
  return { wav, runs };
}

/** Geçici hatalarda (yoğunluk, dakikalık sınır) parçayı birkaç kez yeniden dener; böylece uzun podcast yarıda kalmaz. */
async function requestGeminiSpeech(turns: DialogTurn[], maleVoice: string, femaleVoice: string): Promise<{ wav: Uint8Array; runs: PodcastAudioRun[] }> {
  for (let attempt = 1; ; attempt++) {
    try {
      return await requestGeminiSpeechOnce(turns, maleVoice, femaleVoice);
    } catch (error) {
      const status = error instanceof SpeechRequestError ? error.status : 0;
      const retryAfter = (error as { retryAfter?: number }).retryAfter;
      // Bağlantı kopması (status 0) da geçici sayılır.
      const retryable = status === 0 ? !(error instanceof SpeechRequestError) : RETRYABLE_SPEECH_STATUSES.has(status);
      if (!retryable || attempt >= MAX_SPEECH_ATTEMPTS || (retryAfter !== undefined && retryAfter > MAX_SPEECH_WAIT_SECONDS)) {
        throw error;
      }
      const waitSeconds = retryAfter !== undefined && retryAfter > 0 ? retryAfter : 3 * attempt;
      await new Promise((resolve) => setTimeout(resolve, waitSeconds * 1000));
    }
  }
}

/** Seçili ses Gemini sesi değilse (ör. eski seçim) varsayılan sese düşer. */
function resolveVoices(maleVoiceId: string, femaleVoiceId: string) {
  return {
    maleVoice: isGeminiVoice(maleVoiceId) ? maleVoiceId : DEFAULT_GEMINI_MALE_VOICE,
    femaleVoice: isGeminiVoice(femaleVoiceId) ? femaleVoiceId : DEFAULT_GEMINI_FEMALE_VOICE,
  };
}

/**
 * Podcast senaryosunu Gemini ile seslendirir; tek WAV dosyasının blob URL'sini döner.
 * Bir parça başarısız olursa eksik podcast üretmek yerine hata fırlatır.
 */
export async function generateGeminiPodcastRecording(
  script: string,
  maleVoiceId: string,
  femaleVoiceId: string,
  onProgress?: (done: number, total: number) => void,
): Promise<{ url: string; runs: PodcastAudioRun[] }> {
  const turns = parseDialogTurns(script);
  if (turns.length === 0) {
    throw new Error('Seslendirilecek metin bulunamadı');
  }
  const { maleVoice, femaleVoice } = resolveVoices(maleVoiceId, femaleVoiceId);
  const chunks = chunkTurns(turns);

  const results: Awaited<ReturnType<typeof requestGeminiSpeech>>[] = new Array(chunks.length);
  let next = 0;
  let done = 0;
  onProgress?.(0, chunks.length);

  const worker = async () => {
    while (next < chunks.length) {
      const index = next++;
      results[index] = await requestGeminiSpeech(chunks[index], maleVoice, femaleVoice);
      onProgress?.(++done, chunks.length);
    }
  };
  await Promise.all(Array.from({ length: Math.min(CONCURRENCY, chunks.length) }, worker));

  const wav = concatWavs(results.map((result) => result.wav));
  const runs = results.flatMap((result) => result.runs);
  const verified = runs.every(({ speaker, bytes }) =>
    (speaker === 'male' || speaker === 'female') && Number.isSafeInteger(bytes) && bytes > 0,
  ) && runs.reduce((total, run) => total + run.bytes, 0) === parseWav(wav).data.length;
  return { url: URL.createObjectURL(new Blob([wav as BlobPart], { type: 'audio/wav' })), runs: verified ? runs : [] };
}

export async function generateGeminiPodcastAudio(
  script: string,
  maleVoiceId: string,
  femaleVoiceId: string,
  onProgress?: (done: number, total: number) => void,
): Promise<string> {
  return (await generateGeminiPodcastRecording(script, maleVoiceId, femaleVoiceId, onProgress)).url;
}

const PREVIEW_TEXT: Record<Speaker, string> = {
  male: 'Merhaba, ben Murat. Bugünkü bölümümüze hoş geldiniz.',
  female: 'Merhaba, ben Elif. Sizinle birlikte olmak çok güzel.',
};

/** Tek bir Gemini sesiyle kısa önizleme üretir; blob URL döner. */
export async function generateGeminiVoicePreview(voiceId: string, speaker?: Speaker): Promise<string> {
  const voice = isGeminiVoice(voiceId) ? voiceId : DEFAULT_GEMINI_MALE_VOICE;
  const role = speaker ?? (GEMINI_VOICES.find((v) => v.id === voice)?.gender === 'Kadın' ? 'female' : 'male');
  // Önizlemede yeniden deneme yok: kullanıcı düğmeye basıp bekliyor, hata hemen gösterilmeli.
  const { wav } = await requestGeminiSpeechOnce([{ speaker: role, text: PREVIEW_TEXT[role] }], voice, voice);
  return URL.createObjectURL(new Blob([wav as BlobPart], { type: 'audio/wav' }));
}
