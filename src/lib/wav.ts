// WAV (RIFF, PCM) yardımcıları. Gizli bilgi içermez; hem sunucu hem istemci kullanır.

export interface PodcastAudioRun {
  speaker: 'male' | 'female';
  bytes: number;
}

export interface PcmFormat {
  sampleRate: number;
  channels: number;
  bitsPerSample: number;
}

/** Gemini TTS'in ham PCM çıktısı: 24 kHz, mono, 16 bit. */
export const GEMINI_PCM_FORMAT: PcmFormat = { sampleRate: 24_000, channels: 1, bitsPerSample: 16 };

export function isWav(bytes: Uint8Array): boolean {
  return bytes.length >= 12 && ascii(bytes, 0, 4) === 'RIFF' && ascii(bytes, 8, 4) === 'WAVE';
}

/** Ham PCM verisinin başına 44 baytlık WAV başlığı ekler. */
export function pcmToWav(pcm: Uint8Array, format: PcmFormat): Uint8Array {
  const out = new Uint8Array(44 + pcm.length);
  out.set(wavHeader(pcm.length, format), 0);
  out.set(pcm, 44);
  return out;
}

/** WAV dosyasından biçimi ve PCM verisini çıkarır. */
export function parseWav(bytes: Uint8Array): { format: PcmFormat; data: Uint8Array } {
  if (!isWav(bytes)) {
    throw new Error('Geçersiz WAV verisi');
  }
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let format: PcmFormat | null = null;
  let offset = 12;
  while (offset + 8 <= bytes.length) {
    const id = ascii(bytes, offset, 4);
    const declared = view.getUint32(offset + 4, true);
    const start = offset + 8;
    // Akış biçiminde boyut 0 ya da 0xFFFFFFFF olabilir: verinin sonuna kadar al.
    const size = declared === 0 || start + declared > bytes.length ? bytes.length - start : declared;
    if (id === 'fmt ') {
      format = {
        channels: view.getUint16(start + 2, true),
        sampleRate: view.getUint32(start + 4, true),
        bitsPerSample: view.getUint16(start + 14, true),
      };
    } else if (id === 'data') {
      if (!format) {
        throw new Error('WAV biçim bilgisi eksik');
      }
      return { format, data: bytes.subarray(start, start + size) };
    }
    offset = start + size + (size % 2);
  }
  throw new Error('WAV ses verisi bulunamadı');
}

/** Aynı biçimdeki WAV dosyalarını sırayla tek bir WAV dosyasında birleştirir. */
export function concatWavs(files: Uint8Array[]): Uint8Array {
  if (files.length === 0) {
    throw new Error('Birleştirilecek ses yok');
  }
  const parsed = files.map(parseWav);
  const format = parsed[0].format;
  for (const { format: other } of parsed) {
    if (
      other.sampleRate !== format.sampleRate ||
      other.channels !== format.channels ||
      other.bitsPerSample !== format.bitsPerSample
    ) {
      throw new Error('Ses parçalarının biçimleri farklı');
    }
  }
  const total = parsed.reduce((sum, part) => sum + part.data.length, 0);
  const pcm = new Uint8Array(total);
  let offset = 0;
  for (const { data } of parsed) {
    pcm.set(data, offset);
    offset += data.length;
  }
  return pcmToWav(pcm, format);
}

function wavHeader(dataLength: number, { sampleRate, channels, bitsPerSample }: PcmFormat): Uint8Array {
  const header = new Uint8Array(44);
  const view = new DataView(header.buffer);
  const blockAlign = (channels * bitsPerSample) / 8;
  writeAscii(header, 0, 'RIFF');
  view.setUint32(4, 36 + dataLength, true);
  writeAscii(header, 8, 'WAVE');
  writeAscii(header, 12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, channels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * blockAlign, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, bitsPerSample, true);
  writeAscii(header, 36, 'data');
  view.setUint32(40, dataLength, true);
  return header;
}

function ascii(bytes: Uint8Array, offset: number, length: number): string {
  return String.fromCharCode(...bytes.subarray(offset, offset + length));
}

function writeAscii(bytes: Uint8Array, offset: number, text: string): void {
  for (let i = 0; i < text.length; i++) {
    bytes[offset + i] = text.charCodeAt(i);
  }
}
