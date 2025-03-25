import { uploadPodcastFile } from '@/lib/supabase';
import { fetchWithRetry, fetchWithCorsProxy, simpleGetRequest } from '@/lib/api-client';

interface Voice {
  id: string;
  name: string;
  gender: string;
  preview: string | null;
  description: string;
}

// ElevenLabs API Voice response arayüzü
interface ElevenLabsVoice {
  voice_id: string;
  name: string;
  labels?: {
    gender?: string;
    description?: string;
  };
  preview_url?: string;
}

/**
 * ElevenLabs API'dan mevcut sesleri getirir
 */
export async function getVoices(): Promise<Voice[]> {
  try {
    const apiKey = process.env.NEXT_PUBLIC_ELEVENLABS_API_KEY;
    const apiUrl = process.env.NEXT_PUBLIC_ELEVENLABS_API_URL;
    
    if (!apiKey || apiKey === 'your-elevenlabs-api-key-here' || apiKey === 'mock_elevenlabs_key' || apiKey === 'BURAYA_ÇALIŞAN_API_ANAHTARINIZI_YAZIN') {
      console.warn('ElevenLabs API anahtarı bulunamadı veya test anahtarı kullanılıyor');
      throw new Error('ElevenLabs API key bulunamadı veya geçersiz');
    }
    
    if (!apiUrl) {
      console.warn('ElevenLabs API URL tanımlanmamış');
      throw new Error('ElevenLabs API URL bulunamadı');
    }
    
    console.log('ElevenLabs API isteği gönderiliyor...');
    console.log('API URL:', apiUrl);
    
    try {
      // Doğrudan basit bir fetch isteği yaparak API'ye erişmeyi dene
      console.log('Direkt fetch ile API erişimi deneniyor...');
      const response = await fetch(`${apiUrl}/voices`, {
        method: 'GET',
        headers: {
          'Accept': 'application/json',
          'xi-api-key': apiKey
        }
      });
      
      if (!response.ok) {
        throw new Error(`ElevenLabs API hatası: ${response.status}`);
      }
      
      const data = await response.json();
      
      if (!data.voices || !Array.isArray(data.voices)) {
        throw new Error('API geçersiz veri döndürdü');
      }
      
      const voices = data.voices.map((voice: ElevenLabsVoice) => ({
        id: voice.voice_id,
        name: voice.name,
        gender: voice.labels?.gender === 'male' ? 'Erkek' : voice.labels?.gender === 'female' ? 'Kadın' : 'Diğer',
        description: voice.labels?.description || voice.name,
        preview: voice.preview_url || null
      }));
      
      console.log(`${voices.length} adet ses başarıyla alındı`);
      return voices;
    } catch (fetchError) {
      console.error('API isteği sırasında hata:', fetchError);
      throw fetchError;
    }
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
    const apiKey = process.env.NEXT_PUBLIC_ELEVENLABS_API_KEY;
    const apiUrl = process.env.NEXT_PUBLIC_ELEVENLABS_API_URL;
    
    if (!apiKey || apiKey === 'your-elevenlabs-api-key-here' || apiKey === 'mock_elevenlabs_key' || apiKey === 'BURAYA_ÇALIŞAN_API_ANAHTARINIZI_YAZIN') {
      console.warn('ElevenLabs API anahtarı bulunamadı veya test anahtarı kullanılıyor');
      return '/default-audio.mp3';
    }
    
    if (!apiUrl) {
      console.warn('ElevenLabs API URL tanımlanmamış');
      return '/default-audio.mp3';
    }
    
    console.log('Ses önizleme isteği gönderiliyor...');
    console.log('Voice ID:', voiceId);
    const previewText = "Merhaba, ben sizin için podcast sunucusu olabilirim.";
    
    try {
      // Fetch kullanarak API çağrısı
      const response = await fetch(`${apiUrl}/text-to-speech/${voiceId}`, {
        method: 'POST',
        headers: {
          'Accept': 'audio/mpeg',
          'Content-Type': 'application/json',
          'xi-api-key': apiKey
        },
        body: JSON.stringify({
          text: previewText,
          model_id: 'eleven_multilingual_v2',
          voice_settings: {
            stability: 0.75,
            similarity_boost: 0.75
          }
        })
      });
      
      console.log('Önizleme API yanıt durumu:', response.status);

      if (!response.ok) {
        const errorText = await response.text();
        console.error('Ses önizleme API hata yanıtı:', errorText);
        throw new Error(`Ses önizleme hatası: ${response.status}`);
      }
      
      // Response'dan blob oluştur
      const audioBlob = await response.blob();
      
      // Blob için URL oluştur - client-side kontrolü yap
      if (typeof window === 'undefined') {
        // Server-side için boş audio URL döndür
        console.log('Server-side render tespit edildi, varsayılan ses URL döndürülüyor.');
        return '/default-audio.mp3';
      }
      
      const audioUrl = URL.createObjectURL(audioBlob);
      console.log('Ses önizleme URL oluşturuldu:', audioUrl.substring(0, 30) + '...');
      
      return audioUrl;
    } catch (fetchError) {
      console.error('Ses önizleme API isteği hatası:', fetchError);
      return '/default-audio.mp3';
    }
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
  try {
    const apiKey = process.env.NEXT_PUBLIC_ELEVENLABS_API_KEY;
    const apiUrl = process.env.NEXT_PUBLIC_ELEVENLABS_API_URL;
    
    if (!apiKey || apiKey === 'your-elevenlabs-api-key-here' || apiKey === 'mock_elevenlabs_key' || apiKey === 'BURAYA_ÇALIŞAN_API_ANAHTARINIZI_YAZIN') {
      console.log('ElevenLabs API anahtarı bulunamadı veya geçersiz, OpenAI TTS API deneniyor...');
      return await generateOpenAIAudio(script, maleVoiceId, femaleVoiceId, voiceSettings);
    }
    
    if (!apiUrl) {
      console.warn('ElevenLabs API URL tanımlanmamış, OpenAI TTS API deneniyor...');
      return await generateOpenAIAudio(script, maleVoiceId, femaleVoiceId, voiceSettings);
    }
    
    console.log('Podcast seslendirme başlatılıyor...');
    console.log('API URL:', apiUrl);
    console.log('API Key:', apiKey.substring(0, 5) + '...');
    console.log('Erkek Ses ID:', maleVoiceId);
    console.log('Kadın Ses ID:', femaleVoiceId);
    
    // Analiz için scripti yazdır
    console.log('Script örneği (ilk 100 karakter):', script.substring(0, 100) + '...');
    console.log('Script toplam uzunluğu:', script.length, 'karakter');
    
    // ElevenLabs API'si style parametresi için 0.0-1.0 arasında değer kabul eder
    // Emphasis değerini bu aralığa sınırlandıralım
    const limitedEmphasis = Math.min(voiceSettings.emphasis, 1.0);
    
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
            const maleResponse = await fetch(`${apiUrl}/text-to-speech/${maleVoiceId}`, {
              method: 'POST',
              headers: {
                'Accept': 'audio/mpeg',
                'Content-Type': 'application/json',
                'xi-api-key': apiKey
              },
              body: JSON.stringify({
                text: chunk || "Merhaba, ben erkek sunucuyum.",
                model_id: 'eleven_multilingual_v2',
                voice_settings: {
                  stability: 0.75,
                  similarity_boost: 0.75,
                  style: limitedEmphasis,
                  speed: voiceSettings.speed
                }
              })
            });
            
            if (!maleResponse.ok) {
              console.error(`Erkek sesi parça ${i+1} oluşturma hatası: ${maleResponse.status}`);
              
              if (maleResponse.status === 422) {
                // İçerik işlenemedi hatası - OpenAI'ya yönlendirme yap
                throw new Error(`Erkek sesi oluşturma hatası: 422 - Metin işlenemedi`);
              }
              
              // Diğer hata türleri
              const errorText = await maleResponse.text();
              console.error('Hata detayı:', errorText);
              throw new Error(`Erkek sesi oluşturma hatası: ${maleResponse.status}`);
            }
            
            const blob = await maleResponse.blob();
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
            const femaleResponse = await fetch(`${apiUrl}/text-to-speech/${femaleVoiceId}`, {
              method: 'POST',
              headers: {
                'Accept': 'audio/mpeg',
                'Content-Type': 'application/json',
                'xi-api-key': apiKey
              },
              body: JSON.stringify({
                text: chunk || "Merhaba, ben kadın sunucuyum.",
                model_id: 'eleven_multilingual_v2',
                voice_settings: {
                  stability: 0.75,
                  similarity_boost: 0.75,
                  style: limitedEmphasis,
                  speed: voiceSettings.speed
                }
              })
            });
            
            if (!femaleResponse.ok) {
              console.error(`Kadın sesi parça ${i+1} oluşturma hatası: ${femaleResponse.status}`);
              
              if (femaleResponse.status === 422) {
                // İçerik işlenemedi hatası - OpenAI'ya yönlendirme yap
                throw new Error(`Kadın sesi oluşturma hatası: 422 - Metin işlenemedi`);
              }
              
              // Diğer hata türleri
              const errorText = await femaleResponse.text();
              console.error('Hata detayı:', errorText);
              throw new Error(`Kadın sesi oluşturma hatası: ${femaleResponse.status}`);
            }
            
            const blob = await femaleResponse.blob();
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
 * Metni belirli karakter sayısı altında bölümlere ayırır
 */
function splitTextIntoChunks(text: string, maxChunkSize: number): string[] {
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
function concatenateArrayBuffers(buffers: ArrayBuffer[]): ArrayBuffer {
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

/**
 * OpenAI TTS API kullanarak ses oluşturma
 */
async function generateOpenAIAudio(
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
    const openAIKey = process.env.NEXT_PUBLIC_OPENAI_API_KEY;
    
    if (!openAIKey || openAIKey === 'your-openai-api-key-here') {
      console.warn('OpenAI API anahtarı bulunamadı veya geçersiz, varsayılan ses dosyası kullanılıyor...');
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
    
    // Erkek ve kadın metinlerini birleştir
    const maleText = maleLines.join(' ');
    const femaleText = femaleLines.join(' ');
    
    console.log(`Erkek metni: ${maleLines.length} satır`);
    console.log(`Kadın metni: ${femaleLines.length} satır`);
    
    let maleAudioBlob: Blob | null = null;
    let femaleAudioBlob: Blob | null = null;
    
    // Erkek sesini oluştur
    if (maleLines.length > 0) {
      try {
        console.log('Erkek sesi oluşturuluyor (OpenAI)...');
        const maleResponse = await fetch('https://api.openai.com/v1/audio/speech', {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${openAIKey}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            model: 'tts-1',
            input: maleText,
            voice: 'alloy', // Erkek sesi: alloy, echo, fable, onyx
            response_format: 'mp3',
            speed: voiceSettings.speed
          })
        });
        
        if (!maleResponse.ok) {
          console.error('OpenAI erkek sesi oluşturma hatası:', maleResponse.status);
        } else {
          maleAudioBlob = await maleResponse.blob();
          console.log('Erkek sesi başarıyla oluşturuldu (OpenAI), boyut:', maleAudioBlob.size);
        }
      } catch (maleError) {
        console.error('OpenAI erkek sesi oluşturma hatası:', maleError);
      }
    }
    
    // Kadın sesini oluştur
    if (femaleLines.length > 0) {
      try {
        console.log('Kadın sesi oluşturuluyor (OpenAI)...');
        const femaleResponse = await fetch('https://api.openai.com/v1/audio/speech', {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${openAIKey}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            model: 'tts-1',
            input: femaleText,
            voice: 'nova', // Kadın sesi: nova, shimmer
            response_format: 'mp3',
            speed: voiceSettings.speed
          })
        });
        
        if (!femaleResponse.ok) {
          console.error('OpenAI kadın sesi oluşturma hatası:', femaleResponse.status);
        } else {
          femaleAudioBlob = await femaleResponse.blob();
          console.log('Kadın sesi başarıyla oluşturuldu (OpenAI), boyut:', femaleAudioBlob.size);
        }
      } catch (femaleError) {
        console.error('OpenAI kadın sesi oluşturma hatası:', femaleError);
      }
    }
    
    // Client-side kontrolü
    if (typeof window === 'undefined') {
      // Server-side için varsayılan audio URL döndür
      return '/default-audio.mp3';
    }
    
    // Blob için URL oluştur ve döndür
    if (maleAudioBlob && femaleAudioBlob) {
      // İki ses dosyasını birleştir
      const maleArrayBuffer = await maleAudioBlob.arrayBuffer();
      const femaleArrayBuffer = await femaleAudioBlob.arrayBuffer();
      
      // İki array buffer'ı birleştir
      const combinedBuffer = new Uint8Array(maleArrayBuffer.byteLength + femaleArrayBuffer.byteLength);
      combinedBuffer.set(new Uint8Array(maleArrayBuffer), 0);
      combinedBuffer.set(new Uint8Array(femaleArrayBuffer), maleArrayBuffer.byteLength);
      
      // Yeni bir blob oluştur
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