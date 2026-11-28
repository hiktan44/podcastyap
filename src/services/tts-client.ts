// İSTEMCİ TARAFI: Bu dosyada hiçbir sağlayıcı API anahtarı YOK.
// Seslendirme kendi sunucumuzdaki /api/tts/speech ucunda yapılır; anahtarlar yalnız
// sunucudaki ELEVENLABS_API_KEY ve OPENAI_API_KEY ortam değişkenlerinde durur (bkz. src/server/tts.ts).

import { isOpenAIEnabled } from './openai';

export type SpeechRequest =
  | { provider: 'elevenlabs'; voiceId: string; text: string; speed?: number; style?: number }
  | { provider: 'openai'; voice: 'male' | 'female'; text: string; speed?: number };

/** Bir metin parçasını sunucu ucu üzerinden seslendirir; MP3 blob döner. */
export async function requestSpeech(body: SpeechRequest): Promise<Blob> {
  const response = await fetch('/api/tts/speech', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!response.ok) {
    const data = await response.json().catch(() => ({}));
    throw new Error(data?.error || `Seslendirme hatası: ${response.status}`);
  }
  return response.blob();
}

/**
 * Metni belirli karakter sayısı altında bölümlere ayırır
 */
export function splitTextIntoChunks(text: string, maxChunkSize: number): string[] {
  if (text.length <= maxChunkSize) {
    return [text];
  }
  
  const chunks: string[] = [];
  let currentChunk = '';
  const sentences = text.split(/(?<=[.!?])\s+/);
  
  for (const sentence of sentences) {
    // Eğer cümle tek başına çok uzunsa
    if (sentence.length > maxChunkSize) {
      // Önceki chunk'ı ekle
      if (currentChunk.length > 0) {
        chunks.push(currentChunk);
        currentChunk = '';
      }
      
      // Uzun cümleyi kelime kelime böl
      const words = sentence.split(/\s+/);
      let tempChunk = '';
      
      for (const word of words) {
        if ((tempChunk + ' ' + word).length <= maxChunkSize) {
          tempChunk += (tempChunk ? ' ' : '') + word;
        } else {
          chunks.push(tempChunk);
          tempChunk = word;
        }
      }
      
      if (tempChunk) {
        currentChunk = tempChunk;
      }
    } 
    // Normal uzunlukta cümle
    else if ((currentChunk + (currentChunk ? ' ' : '') + sentence).length <= maxChunkSize) {
      currentChunk += (currentChunk ? ' ' : '') + sentence;
    } else {
      chunks.push(currentChunk);
      currentChunk = sentence;
    }
  }
  
  if (currentChunk.length > 0) {
    chunks.push(currentChunk);
  }
  
  return chunks;
}

/**
 * ArrayBuffer listesini tek bir ArrayBuffer'a birleştirir
 */
export function concatenateArrayBuffers(buffers: ArrayBuffer[]): ArrayBuffer {
  // Toplam büyüklüğü hesapla
  let totalLength = 0;
  for (const buffer of buffers) {
    totalLength += buffer.byteLength;
  }
  
  // Yeni bir buffer oluştur ve içeriği kopyala
  const result = new Uint8Array(totalLength);
  let offset = 0;
  
  for (const buffer of buffers) {
    result.set(new Uint8Array(buffer), offset);
    offset += buffer.byteLength;
  }
  
  return result.buffer;
}

/**
 * OpenAI TTS kullanarak ses oluşturma (yedek; sunucu ucu üzerinden)
 */
export async function generateOpenAIAudio(
  script: string, 
  maleVoiceId: string,
  femaleVoiceId: string,
  voiceSettings = {
    speed: 1.0,
    pitch: 0,
    emphasis: 1.0
  }
): Promise<string> {
  try {
    if (!isOpenAIEnabled()) {
      console.warn('OpenAI seslendirmesi kapalı, varsayılan ses dosyası kullanılıyor...');
      return '/default-audio.mp3';
    }

    // Blob URL yalnız tarayıcıda oluşturulabilir
    if (typeof window === 'undefined') {
      return '/default-audio.mp3';
    }
    
    console.log('OpenAI TTS API ile ses oluşturuluyor...');
    
    // Script'i erkek ve kadın konuşmalarına ayır
    const lines = script.split('\n');
    
    const maleLines: string[] = [];
    const femaleLines: string[] = [];
    
    let hasValidContent = false;
    
    lines.forEach(line => {
      // Boş satırları atla
      if (!line.trim()) return;
      
      const lowerLine = line.toLowerCase();
      if (lowerLine.startsWith('erkek:')) {
        maleLines.push(line.replace(/^erkek:/i, '').trim());
        hasValidContent = true;
      } else if (lowerLine.startsWith('kadın:')) {
        femaleLines.push(line.replace(/^kadın:/i, '').trim());
        hasValidContent = true;
      } else {
        // Etiket bulunamadı, varsayılan olarak erkek sesine ekle
        maleLines.push(line.trim());
      }
    });
    
    // İçerik doğrulama
    if (!hasValidContent) {
      console.error('Geçerli podcast içeriği bulunamadı. "Erkek:" veya "Kadın:" etiketleri gereklidir.');
      return '/default-audio.mp3';
    }
    
    console.log(`Erkek metni: ${maleLines.length} satır`);
    console.log(`Kadın metni: ${femaleLines.length} satır`);

    // OpenAI TTS tek istekte en fazla 4096 karakter kabul eder
    const OPENAI_MAX_CHARS = 4000;
    const speed = Math.max(0.25, Math.min(voiceSettings.speed, 4.0));

    const synthesizeAll = async (text: string, voice: 'male' | 'female'): Promise<Blob | null> => {
      const label = voice === 'male' ? 'Erkek' : 'Kadın';
      const blobs: Blob[] = [];
      for (const chunk of splitTextIntoChunks(text, OPENAI_MAX_CHARS)) {
        if (!chunk.trim()) continue;
        try {
          blobs.push(await requestSpeech({ provider: 'openai', voice, text: chunk, speed }));
        } catch (chunkError) {
          console.error(`OpenAI ${label.toLowerCase()} sesi oluşturma hatası:`, chunkError);
        }
      }
      if (blobs.length === 0) return null;
      const buffers = await Promise.all(blobs.map((b) => b.arrayBuffer()));
      const blob = new Blob([concatenateArrayBuffers(buffers)], { type: 'audio/mpeg' });
      console.log(`${label} sesi başarıyla oluşturuldu (OpenAI), boyut:`, blob.size);
      return blob;
    };

    const maleAudioBlob = maleLines.length > 0 ? await synthesizeAll(maleLines.join(' '), 'male') : null;
    const femaleAudioBlob = femaleLines.length > 0 ? await synthesizeAll(femaleLines.join(' '), 'female') : null;
    
    // Blob için URL oluştur ve döndür
    if (maleAudioBlob && femaleAudioBlob) {
      // İki ses dosyasını birleştir
      const combinedBuffer = concatenateArrayBuffers([
        await maleAudioBlob.arrayBuffer(),
        await femaleAudioBlob.arrayBuffer()
      ]);
      const combinedBlob = new Blob([combinedBuffer], { type: 'audio/mpeg' });
      const audioUrl = URL.createObjectURL(combinedBlob);
      console.log('Birleştirilmiş ses URL oluşturuldu (OpenAI):', audioUrl.substring(0, 30) + '...');
      return audioUrl;
    } else if (maleAudioBlob) {
      const audioUrl = URL.createObjectURL(maleAudioBlob);
      console.log('Sadece erkek sesi URL oluşturuldu (OpenAI):', audioUrl.substring(0, 30) + '...');
      return audioUrl;
    } else if (femaleAudioBlob) {
      const audioUrl = URL.createObjectURL(femaleAudioBlob);
      console.log('Sadece kadın sesi URL oluşturuldu (OpenAI):', audioUrl.substring(0, 30) + '...');
      return audioUrl;
    }
    
    console.log('Hiçbir ses oluşturulamadı, varsayılan ses dosyası kullanılıyor...');
    return '/default-audio.mp3';
  } catch (error) {
    console.error('OpenAI TTS API hatası:', error);
    return '/default-audio.mp3';
  }
}
