// Gemini TTS hazır sesleri. Gizli bilgi içermez; hem sunucu (doğrulama) hem istemci (ses seçimi) kullanır.
// Açıklamalar Gemini belgelerindeki ses karakterlerinin Türkçesidir.

export interface GeminiVoice {
  id: string;
  name: string;
  gender: 'Erkek' | 'Kadın';
  description: string;
}

export const GEMINI_VOICES: readonly GeminiVoice[] = [
  { id: 'Sadaltager', name: 'Sadaltager', gender: 'Erkek', description: 'Olgun ve bilgili' },
  { id: 'Algenib', name: 'Algenib', gender: 'Erkek', description: 'Tok ve boğuk' },
  { id: 'Charon', name: 'Charon', gender: 'Erkek', description: 'Bilgilendirici' },
  { id: 'Puck', name: 'Puck', gender: 'Erkek', description: 'Neşeli' },
  { id: 'Fenrir', name: 'Fenrir', gender: 'Erkek', description: 'Heyecanlı' },
  { id: 'Orus', name: 'Orus', gender: 'Erkek', description: 'Kararlı' },
  { id: 'Enceladus', name: 'Enceladus', gender: 'Erkek', description: 'Nefesli' },
  { id: 'Iapetus', name: 'Iapetus', gender: 'Erkek', description: 'Net' },
  { id: 'Umbriel', name: 'Umbriel', gender: 'Erkek', description: 'Rahat' },
  { id: 'Algieba', name: 'Algieba', gender: 'Erkek', description: 'Akıcı' },
  { id: 'Rasalgethi', name: 'Rasalgethi', gender: 'Erkek', description: 'Bilgilendirici' },
  { id: 'Alnilam', name: 'Alnilam', gender: 'Erkek', description: 'Kararlı' },
  { id: 'Schedar', name: 'Schedar', gender: 'Erkek', description: 'Dengeli' },
  { id: 'Achird', name: 'Achird', gender: 'Erkek', description: 'Samimi' },
  { id: 'Zubenelgenubi', name: 'Zubenelgenubi', gender: 'Erkek', description: 'Gündelik' },
  { id: 'Sadachbia', name: 'Sadachbia', gender: 'Erkek', description: 'Canlı' },
  { id: 'Kore', name: 'Kore', gender: 'Kadın', description: 'Kararlı' },
  { id: 'Zephyr', name: 'Zephyr', gender: 'Kadın', description: 'Parlak' },
  { id: 'Leda', name: 'Leda', gender: 'Kadın', description: 'Genç' },
  { id: 'Aoede', name: 'Aoede', gender: 'Kadın', description: 'Ferah' },
  { id: 'Callirrhoe', name: 'Callirrhoe', gender: 'Kadın', description: 'Rahat' },
  { id: 'Autonoe', name: 'Autonoe', gender: 'Kadın', description: 'Parlak' },
  { id: 'Despina', name: 'Despina', gender: 'Kadın', description: 'Akıcı' },
  { id: 'Erinome', name: 'Erinome', gender: 'Kadın', description: 'Net' },
  { id: 'Laomedeia', name: 'Laomedeia', gender: 'Kadın', description: 'Neşeli' },
  { id: 'Achernar', name: 'Achernar', gender: 'Kadın', description: 'Yumuşak' },
  { id: 'Gacrux', name: 'Gacrux', gender: 'Kadın', description: 'Olgun' },
  { id: 'Pulcherrima', name: 'Pulcherrima', gender: 'Kadın', description: 'İddialı' },
  { id: 'Vindemiatrix', name: 'Vindemiatrix', gender: 'Kadın', description: 'Nazik' },
  { id: 'Sulafat', name: 'Sulafat', gender: 'Kadın', description: 'Sıcak' },
];

// Murat için olgun, tok bir ses (canlı ölçümde en düşük perdeli erkek seslerden).
export const DEFAULT_GEMINI_MALE_VOICE = 'Sadaltager';
export const DEFAULT_GEMINI_FEMALE_VOICE = 'Kore';

const VOICE_IDS = new Set(GEMINI_VOICES.map((voice) => voice.id));

export function isGeminiVoice(id: unknown): id is string {
  return typeof id === 'string' && VOICE_IDS.has(id);
}

/** Bir seslendirme isteğinin üst sınırı (karakter); istemci parçaları bunun altında tutar. */
export const GEMINI_TTS_MAX_CHARS = 2500;
/** Bir seslendirme isteğindeki en fazla konuşma sırası. */
export const GEMINI_TTS_MAX_TURNS = 80;
