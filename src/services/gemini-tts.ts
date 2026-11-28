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
import { concatWavs } from '@/lib/wav';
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

async function requestGeminiSpeech(turns: DialogTurn[], maleVoice: string, femaleVoice: string): Promise<Uint8Array> {
  const response = await fetch('/api/tts/speech', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ provider: 'gemini', turns, maleVoice, femaleVoice }),
  });
  if (!response.ok) {
    const data = await response.json().catch(() => ({}));
    throw new Error(data?.error || `Seslendirme hatası: ${response.status}`);
  }
  return new Uint8Array(await response.arrayBuffer());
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
export async function generateGeminiPodcastAudio(
  script: string,
  maleVoiceId: string,
  femaleVoiceId: string,
  onProgress?: (done: number, total: number) => void,
): Promise<string> {
  const turns = parseDialogTurns(script);
  if (turns.length === 0) {
    throw new Error('Seslendirilecek metin bulunamadı');
  }
  const { maleVoice, femaleVoice } = resolveVoices(maleVoiceId, femaleVoiceId);
  const chunks = chunkTurns(turns);

  const results: Uint8Array[] = new Array(chunks.length);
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

  const wav = concatWavs(results);
  return URL.createObjectURL(new Blob([wav as BlobPart], { type: 'audio/wav' }));
}

const PREVIEW_TEXT: Record<Speaker, string> = {
  male: 'Merhaba, ben Murat. Bugünkü bölümümüze hoş geldiniz.',
  female: 'Merhaba, ben Elif. Sizinle birlikte olmak çok güzel.',
};

/** Tek bir Gemini sesiyle kısa önizleme üretir; blob URL döner. */
export async function generateGeminiVoicePreview(voiceId: string, speaker?: Speaker): Promise<string> {
  const voice = isGeminiVoice(voiceId) ? voiceId : DEFAULT_GEMINI_MALE_VOICE;
  const role = speaker ?? (GEMINI_VOICES.find((v) => v.id === voice)?.gender === 'Kadın' ? 'female' : 'male');
  const wav = await requestGeminiSpeech([{ speaker: role, text: PREVIEW_TEXT[role] }], voice, voice);
  return URL.createObjectURL(new Blob([wav as BlobPart], { type: 'audio/wav' }));
}
