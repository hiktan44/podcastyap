// İSTEMCİ TARAFI: Bu dosyada hiçbir sağlayıcı API anahtarı YOK.
// Ses listesi ve seslendirme kendi sunucumuzdaki /api/tts/voices ve /api/tts/speech
// uçlarında yapılır; anahtarlar yalnız sunucudaki ELEVENLABS_API_KEY ve OPENAI_API_KEY
// ortam değişkenlerinde durur (bkz. src/server/tts.ts).

import { concatenateArrayBuffers, generateOpenAIAudio, requestSpeech, splitTextIntoChunks } from './tts-client';
import { generateGeminiPodcastAudio, isGeminiTtsEnabled } from './gemini-tts';

interface Voice {
  id: string;
  name: string;
  gender: string;
  preview: string | null;
  description: string;
}

/**
 * ElevenLabs seslendirmesinin kullanılıp kullanılmayacağı.
 * Gizli bilgi değildir; yalnız açık/kapalı bayrağıdır. Anahtarın kendisi sunucudadır.
 */
export function isElevenLabsEnabled(): boolean {
  return process.env.NEXT_PUBLIC_ELEVENLABS_ENABLED === 'true';
}

/**
 * Seslendirme için kullanılabilir sesleri getirir (sunucu ucu üzerinden)
 */
export async function getVoices(): Promise<Voice[]> {
  try {
    if (!isElevenLabsEnabled()) {
      console.warn('ElevenLabs seslendirmesi kapalı');
      throw new Error('ElevenLabs seslendirmesi kapalı');
    }

    console.log('Ses listesi isteniyor...');
    const response = await fetch('/api/tts/voices', {
      method: 'POST',
      headers: { 'Accept': 'application/json' }
    });

    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      throw new Error(data?.error || `Ses listesi hatası: ${response.status}`);
    }
    if (!Array.isArray(data?.voices)) {
      throw new Error('Sunucu geçersiz ses listesi döndürdü');
    }

    console.log(`${data.voices.length} adet ses başarıyla alındı`);
    return data.voices as Voice[];
  } catch (error) {
    console.error('ElevenLabs sesleri alınamadı:', error);
    throw error;
  }
}

/**
 * Ses önizleme için kısa bir metin okutarak ses oluşturur
 */
export async function generateVoicePreview(voiceId: string): Promise<string> {
  try {
    if (!isElevenLabsEnabled()) {
      console.warn('ElevenLabs seslendirmesi kapalı');
      return '/default-audio.mp3';
    }

    // Blob URL yalnız tarayıcıda oluşturulabilir
    if (typeof window === 'undefined') {
      return '/default-audio.mp3';
    }

    console.log('Ses önizleme isteği gönderiliyor...');
    console.log('Voice ID:', voiceId);
    const previewText = "Merhaba, ben sizin için podcast sunucusu olabilirim.";

    const audioBlob = await requestSpeech({ provider: 'elevenlabs', voiceId, text: previewText });
    const audioUrl = URL.createObjectURL(audioBlob);
    console.log('Ses önizleme URL oluşturuldu:', audioUrl.substring(0, 30) + '...');
    return audioUrl;
  } catch (error) {
    console.error('Ses önizleme işlemi başarısız:', error);
    console.log('Varsayılan ses dosyası kullanılıyor...');
    return '/default-audio.mp3';
  }
}

/**
 * Podcast scriptini seslendirme
 */
export async function generatePodcastAudio(
  script: string, 
  maleVoiceId: string, 
  femaleVoiceId: string, 
  voiceSettings = {
    speed: 1.0,
    pitch: 0,
    emphasis: 1.0
  }
): Promise<string> {
  // Gemini seslendirmesi açıksa öncelik onda. Hata, sonuç sayfasında gösterilmek üzere yukarı iletilir.
  if (isGeminiTtsEnabled()) {
    return generateGeminiPodcastAudio(script, maleVoiceId, femaleVoiceId);
  }

  try {
    if (!isElevenLabsEnabled()) {
      console.log('ElevenLabs seslendirmesi kapalı, OpenAI TTS API deneniyor...');
      return await generateOpenAIAudio(script, maleVoiceId, femaleVoiceId, voiceSettings);
    }
    
    console.log('Podcast seslendirme başlatılıyor...');
    console.log('Erkek Ses ID:', maleVoiceId);
    console.log('Kadın Ses ID:', femaleVoiceId);
    
    // Analiz için scripti yazdır
    console.log('Script örneği (ilk 100 karakter):', script.substring(0, 100) + '...');
    console.log('Script toplam uzunluğu:', script.length, 'karakter');
    
    // ElevenLabs API'si style parametresi için 0.0-1.0 arasında değer kabul eder
    // Emphasis değerini bu aralığa sınırlandıralım
    const limitedEmphasis = Math.max(0, Math.min(voiceSettings.emphasis, 1.0));
    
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
    if (!hasValidContent && script.length > 100) {
      console.warn('Geçerli podcast formatı bulunamadı, metni dönüştürüyorum...');
      // Metni podcast formatına dönüştürme - basit bir konuşma formatı
      const formattedScript = formatTextToPodcast(script);
      return generatePodcastAudio(formattedScript, maleVoiceId, femaleVoiceId, voiceSettings);
    }
    
    // ElevenLabs karakter limiti: yaklaşık 5000 karakter
    const ELEVENLABS_MAX_CHARS = 4800;
    
    // Erkek konuşmalarını birleştir ve uzunluk kontrolü yap
    const maleText = maleLines.join('\n\n');
    console.log(`Erkek metni: ${maleLines.length} satır, ${maleText.length} karakter`);
    
    // Metin çok uzunsa bölmek gerekebilir
    const maleChunks = splitTextIntoChunks(maleText, ELEVENLABS_MAX_CHARS);
    console.log(`Erkek metni ${maleChunks.length} parçaya bölündü`);
    
    // Kadın konuşmalarını birleştir ve uzunluk kontrolü yap
    const femaleText = femaleLines.join('\n\n');
    console.log(`Kadın metni: ${femaleLines.length} satır, ${femaleText.length} karakter`);
    
    // Metin çok uzunsa bölmek gerekebilir
    const femaleChunks = splitTextIntoChunks(femaleText, ELEVENLABS_MAX_CHARS);
    console.log(`Kadın metni ${femaleChunks.length} parçaya bölündü`);
    
    try {
      // Erkek sesi oluştur
      const maleAudioBlobs: Blob[] = [];
      
      if (maleChunks.length > 0) {
        console.log('Erkek sesi oluşturuluyor...');
        
        // Her bir chunk için ayrı ses dosyası oluştur
        for (let i = 0; i < maleChunks.length; i++) {
          const chunk = maleChunks[i];
          console.log(`Erkek sesi parça ${i+1}/${maleChunks.length} işleniyor (${chunk.length} karakter)`);
          
          try {
            const blob = await requestSpeech({
              provider: 'elevenlabs',
              voiceId: maleVoiceId,
              text: chunk || "Merhaba, ben erkek sunucuyum.",
              style: limitedEmphasis,
              speed: voiceSettings.speed
            });
            console.log(`Erkek sesi parça ${i+1} başarıyla oluşturuldu (${blob.size} byte)`);
            maleAudioBlobs.push(blob);
          } catch (chunkError) {
            console.error(`Erkek sesi parça ${i+1} oluşturma hatası:`, chunkError);
            
            // Parça atlama, diğer parçalarla devam et
            if (maleChunks.length > 1) {
              console.log('Hatalı parça atlanıyor, diğer parçalarla devam ediliyor');
              continue;
            }
            
            // Parça sayısı 1 ise hata fırlat
            throw chunkError;
          }
        }
      } else {
        console.log('Erkek konuşması bulunmadı, erkek sesi oluşturulmadı');
      }
      
      // Kadın sesi oluştur
      const femaleAudioBlobs: Blob[] = [];
      
      if (femaleChunks.length > 0) {
        console.log('Kadın sesi oluşturuluyor...');
        
        // Her bir chunk için ayrı ses dosyası oluştur
        for (let i = 0; i < femaleChunks.length; i++) {
          const chunk = femaleChunks[i];
          console.log(`Kadın sesi parça ${i+1}/${femaleChunks.length} işleniyor (${chunk.length} karakter)`);
          
          try {
            const blob = await requestSpeech({
              provider: 'elevenlabs',
              voiceId: femaleVoiceId,
              text: chunk || "Merhaba, ben kadın sunucuyum.",
              style: limitedEmphasis,
              speed: voiceSettings.speed
            });
            console.log(`Kadın sesi parça ${i+1} başarıyla oluşturuldu (${blob.size} byte)`);
            femaleAudioBlobs.push(blob);
          } catch (chunkError) {
            console.error(`Kadın sesi parça ${i+1} oluşturma hatası:`, chunkError);
            
            // Parça atlama, diğer parçalarla devam et
            if (femaleChunks.length > 1) {
              console.log('Hatalı parça atlanıyor, diğer parçalarla devam ediliyor');
              continue;
            }
            
            // Parça sayısı 1 ise hata fırlat
            throw chunkError;
          }
        }
      } else {
        console.log('Kadın konuşması bulunmadı, kadın sesi oluşturulmadı');
      }
      
      // Client-side kontrolü
      if (typeof window === 'undefined') {
        // Server-side için mock audio URL döndür
        return '/default-audio.mp3';
      }
      
      // Ses dosyalarını birleştir
      let finalAudioBlob: Blob | null = null;
      
      // Erkek ses dosyalarını birleştir
      if (maleAudioBlobs.length > 0) {
        console.log(`${maleAudioBlobs.length} erkek ses parçası birleştiriliyor...`);
        let maleAudioArrayBuffers: ArrayBuffer[] = [];
        
        for (const blob of maleAudioBlobs) {
          maleAudioArrayBuffers.push(await blob.arrayBuffer());
        }
        
        // Tüm erkek array buffer'larını birleştir
        if (maleAudioArrayBuffers.length === 1) {
          finalAudioBlob = maleAudioBlobs[0];
        } else {
          const combinedMaleBuffer = concatenateArrayBuffers(maleAudioArrayBuffers);
          finalAudioBlob = new Blob([combinedMaleBuffer], { type: 'audio/mpeg' });
        }
      }
      
      // Kadın ses dosyalarını birleştir
      if (femaleAudioBlobs.length > 0) {
        console.log(`${femaleAudioBlobs.length} kadın ses parçası birleştiriliyor...`);
        let femaleAudioArrayBuffers: ArrayBuffer[] = [];
        
        for (const blob of femaleAudioBlobs) {
          femaleAudioArrayBuffers.push(await blob.arrayBuffer());
        }
        
        // Tüm kadın array buffer'larını birleştir
        const combinedFemaleBuffer = concatenateArrayBuffers(femaleAudioArrayBuffers);
        
        if (finalAudioBlob === null) {
          finalAudioBlob = new Blob([combinedFemaleBuffer], { type: 'audio/mpeg' });
        } else {
          // Erkek ve kadın seslerini birleştir
          const maleBuffer = await finalAudioBlob.arrayBuffer();
          const combinedBuffer = concatenateArrayBuffers([maleBuffer, combinedFemaleBuffer]);
          finalAudioBlob = new Blob([combinedBuffer], { type: 'audio/mpeg' });
        }
      }
      
      // Hiç ses oluşturulmadıysa
      if (finalAudioBlob === null) {
        console.error('Hiçbir ses oluşturulamadı, OpenAI TTS API deneniyor...');
        return await generateOpenAIAudio(script, maleVoiceId, femaleVoiceId, voiceSettings);
      }
      
      // Blob URL oluştur
      const audioUrl = URL.createObjectURL(finalAudioBlob);
      console.log('Ses URL oluşturuldu:', audioUrl.substring(0, 30) + '...');
      return audioUrl;
    } catch (error) {
      console.error('ElevenLabs ile ses oluşturma hatası:', error);
      console.log('OpenAI TTS API yedek olarak deneniyor...');
      return await generateOpenAIAudio(script, maleVoiceId, femaleVoiceId, voiceSettings);
    }
  } catch (error) {
    console.error('Podcast seslendirme hatası:', error);
    try {
      console.log('OpenAI TTS API yedek olarak deneniyor...');
      return await generateOpenAIAudio(script, maleVoiceId, femaleVoiceId, voiceSettings);
    } catch (openAiError) {
      console.error('OpenAI TTS API hatası:', openAiError);
      return '/default-audio.mp3';
    }
  }
}

/**
 * Düz metni podcast formatına dönüştürür
 */
function formatTextToPodcast(text: string): string {
  const paragraphs = text.split(/\n\s*\n/);
  let result = '';
  let isErkek = true; // İlk konuşma erkekten başlasın
  
  // Giriş ekle
  result += 'Erkek: Merhaba değerli dinleyiciler, podcast yayınımıza hoş geldiniz.\n\n';
  result += 'Kadın: Bugün sizlerle önemli bir konuyu ele alacağız.\n\n';
  
  for (const paragraph of paragraphs) {
    if (paragraph.trim().length === 0) continue;
    
    // Paragrafı cümlelere ayır
    const sentences = paragraph.split(/(?<=[.!?])\s+/);
    
    for (const sentence of sentences) {
      if (sentence.trim().length === 0) continue;
      
      if (isErkek) {
        result += `Erkek: ${sentence.trim()}\n\n`;
      } else {
        result += `Kadın: ${sentence.trim()}\n\n`;
      }
      
      isErkek = !isErkek; // Konuşmacıyı değiştir
    }
  }
  
  // Kapanış ekle
  result += 'Erkek: Bizi dinlediğiniz için teşekkür ederiz.\n\n';
  result += 'Kadın: Bir sonraki bölümde tekrar görüşmek üzere!';
  
  return result;
}
