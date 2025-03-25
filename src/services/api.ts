// API Servisleri
import * as openaiService from './openai';
import * as geminiService from './gemini';
import * as elevenlabsService from './elevenlabs';
import * as deepseekService from './deepseek';
import * as grokService from './grok';

// API için temel URL'yi güvenli bir şekilde elde etmek için yardımcı fonksiyon
const getApiBaseUrl = () => {
  // Sadece tarayıcı ortamında window nesnesini kullan
  if (typeof window !== 'undefined') {
    return window.location.origin;
  }
  // Sunucu tarafında çalışırken varsayılan değer kullan
  return process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000';
};

/**
 * Dosyayı text olarak okumak için yardımcı fonksiyon
 */
const readFileAsText = (file: File): Promise<string> => {
  return new Promise((resolve, reject) => {
    // Dosya tipini kontrol et
    if (!file.type.match('text/plain') && 
        !file.name.endsWith('.txt') && 
        !file.name.endsWith('.md') &&
        !file.type.match('application/json')) {
      console.warn(`Uyarı: ${file.name} desteklenmeyen bir dosya türü olabilir (${file.type})`);
      // Yine de okumaya çalış
    }
    
    const reader = new FileReader();
    reader.onload = () => {
      resolve(reader.result as string);
    };
    reader.onerror = () => {
      reject(new Error(`${file.name} dosyası okunamadı`));
    };
    reader.readAsText(file);
  });
};

// Mock podcast script
const getMockPodcastScript = () => {
  return `Erkek: Merhaba sevgili dinleyiciler, ben Murat. Bugün size tecrübeli bir podcast sunucusu olarak derinlemesine bir konuyu ele alacağız.

Kadın: Ve ben de Elif. Bugünkü bölümümüzde, biraz daha basit ve anlaşılır bir şekilde ilerleyeceğiz. Murat, bugünkü konumuz nedir?

Erkek: Elif, bugünkü konumuz yapay zekanın metin işleme kapasitesi üzerine. Özellikle, metinlerin nasıl işlendiğini ve podcast diyaloğuna nasıl dönüştürüldüğünü ele alacağız.

Kadın: Çok ilginç bir konu seçmişsin, Murat. Yapay zeka ve metin işleme, teknolojinin hızla geliştiği alanlardan biri. Peki, bu süreç tam olarak nasıl işliyor?`;
};

export interface RequestResult {
  success: boolean;
  message?: string;
  audioUrl?: string;
  dialog?: string;
  voices?: Voice[];
  sessionId?: string;
  [key: string]: unknown;
}

/**
 * Dosyalardan podcast script'i oluşturur
 */
export async function generatePodcastFromFiles(
  files: FileList,
  targetDuration: number,
  outputLanguage?: string,
  aiModel?: string
): Promise<string> {
  try {
    // Dosya içeriği bulunamadıysa
    if (!files || files.length === 0) {
      throw new Error('Hiç dosya yüklenmedi');
    }
    
    console.log(`Dosyalardan podcast oluşturuluyor. Hedef süre: ${targetDuration} dakika, Model: ${aiModel || 'default'}`);
    
    // Dosyaları işle ve içeriklerini oku
    const fileContents: string[] = [];
    
    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      console.log(`İşleniyor: ${file.name} (${file.type}, ${file.size} byte)`);
      
      try {
        // Dosyayı text olarak oku
        const text = await readFileAsText(file);
        fileContents.push(text);
        console.log(`Dosya okundu: ${file.name} (${text.length} karakter)`);
      } catch (fileError) {
        console.error(`Dosya okuma hatası (${file.name}):`, fileError);
        // Hataya rağmen işleme devam et
      }
    }
    
    // Dosya içeriği bulunamadıysa hata fırlat
    if (fileContents.length === 0) {
      throw new Error('Okunabilen dosya bulunamadı veya dosyalar boş');
    }
    
    // Tüm içerikleri birleştir
    const combinedText = fileContents.join('\n\n');
    console.log(`Toplam ${combinedText.length} karakter okundu`);
    
    // İçerik çok kısaysa
    if (combinedText.length < 50) {
      throw new Error('Dosya içeriği çok kısa veya boş');
    }

    // API olmadan direkt formatlı içeriği döndür
    if (aiModel === 'none') {
      console.log('AI modeli kullanılmadan direkt içerik formatlanıyor');
      return formatRawTextToPodcast(combinedText, targetDuration);
    }
    
    // Yüklenen içeriği doğrudan seçilen AI'ye gönder
    // Seçilen modele göre AI servisini kullan
    if (aiModel === 'openai' && process.env.NEXT_PUBLIC_OPENAI_API_KEY) {
      try {
        // Host bilgisini al - varsayılan değerler kullan
        const hostProperties = {
          male: "Deneyimli ve bilgili erkek podcast sunucusu. Konulara analitik yaklaşır.",
          female: "Enerjik ve samimi kadın podcast sunucusu. Konuları basit ve anlaşılır hale getirir."
        };
        
        // OpenAI servisine doğrudan içeriği ve sunucu özelliklerini gönder
        const podcastPrompt = createAIPrompt(combinedText, targetDuration, outputLanguage || 'tr', hostProperties);
        return await openaiService.generatePodcastDialog(podcastPrompt, { targetDuration, outputLanguage });
      } catch (error: any) {
        console.error('OpenAI API hatası:', error);
        if (error.message && error.message.includes('maximum context length')) {
          console.warn('İçerik çok büyük! OpenAI API işleyemedi.');
          // İçerik çok büyükse sadece bir kısmını gönder
          const truncatedText = combinedText.substring(0, 12000); // İlk 12000 karakteri al
          const podcastPrompt = createAIPrompt(truncatedText, targetDuration, outputLanguage || 'tr');
          return await openaiService.generatePodcastDialog(podcastPrompt, { targetDuration, outputLanguage });
        }
        
        // Hata durumunda formatlanmış içeriği döndür
        return formatRawTextToPodcast(combinedText, targetDuration);
      }
    } 
    else if (aiModel === 'gemini' && process.env.NEXT_PUBLIC_GOOGLE_GEMINI_API_KEY) {
      try {
        // Host bilgisini al - varsayılan değerler kullan
        const hostProperties = {
          male: "Deneyimli ve bilgili erkek podcast sunucusu. Konulara analitik yaklaşır.",
          female: "Enerjik ve samimi kadın podcast sunucusu. Konuları basit ve anlaşılır hale getirir."
        };
        
        // Gemini API'ye doğrudan içeriği ve sunucu özelliklerini gönder
        const podcastPrompt = createAIPrompt(combinedText, targetDuration, outputLanguage || 'tr', hostProperties);
        const result = await geminiService.generatePodcastDialog(podcastPrompt, { targetDuration, outputLanguage });
        
        // Sonuç kontrolü
        if (!result || result.length < 100) {
          console.warn('Gemini API boş veya çok kısa yanıt döndü, formatlanmış metni kullanıyoruz');
          return formatRawTextToPodcast(combinedText, targetDuration);
        }
        
        console.log('Gemini API yanıtı:', result.substring(0, 100) + '...');
        return result;
      } catch (error: any) {
        console.error('Gemini API hatası:', error);
        console.warn('API hatası nedeniyle direkt formatlanmış içerik döndürülüyor');
        
        try {
          // Gemini başarısız olursa OpenAI'yı deneme
          if (process.env.NEXT_PUBLIC_OPENAI_API_KEY) {
            console.log('Gemini başarısız, OpenAI deneniyor...');
            const podcastPrompt = createAIPrompt(combinedText, targetDuration, outputLanguage || 'tr');
            return await openaiService.generatePodcastDialog(podcastPrompt, { targetDuration, outputLanguage });
          }
        } catch (openaiError) {
          console.error('OpenAI yedek deneme başarısız:', openaiError);
        }
        
        return formatRawTextToPodcast(combinedText, targetDuration);
      }
    }
    
    // Varsayılan olarak mevcut API anahtarlarına göre seç
    if (process.env.NEXT_PUBLIC_OPENAI_API_KEY) {
      try {
        const podcastPrompt = createAIPrompt(combinedText, targetDuration, outputLanguage || 'tr');
        return await openaiService.generatePodcastDialog(podcastPrompt, { targetDuration, outputLanguage });
      } catch (error) {
        console.error('Varsayılan OpenAI API hatası:', error);
      }
    }
    else if (process.env.NEXT_PUBLIC_GOOGLE_GEMINI_API_KEY) {
      try {
        const podcastPrompt = createAIPrompt(combinedText, targetDuration, outputLanguage || 'tr');
        return await geminiService.generatePodcastDialog(podcastPrompt, { targetDuration, outputLanguage });
      } catch (error) {
        console.error('Varsayılan Gemini API hatası:', error);
      }
    }
    
    // Hiçbir API çalışmazsa, formatlanmış içeriği döndür
    console.log('Hiçbir API çalışmadı, formatlanmış metin döndürülüyor');
    return formatRawTextToPodcast(combinedText, targetDuration);
  } catch (error) {
    console.error('Podcast oluşturma hatası:', error);
    // Herhangi bir hata durumunda varsayılan bir podcast metni döndür
    return getDefaultPodcastScript(targetDuration);
  }
}

/**
 * Yapay zeka için podcast oluşturma promptu oluşturur
 */
function createAIPrompt(
  content: string, 
  targetDuration: number,
  language: string = 'tr',
  hostProperties: {male: string, female: string} = {
    male: "Deneyimli ve bilgili erkek podcast sunucusu",
    female: "Enerjik ve samimi kadın podcast sunucusu"
  }
): string {
  const wordCount = Math.round(targetDuration * 150); // Dakika başına yaklaşık 150 kelime
  const languageText = language === 'tr' ? 'Türkçe' : language === 'en' ? 'İngilizce' : language;
  
  return `
# Podcast Oluşturma Görevi

## İçerik
Aşağıdaki içeriği kullanarak bir podcast senaryosu oluştur:

${content}

## Süre ve Format
- Podcast Süresi: ${targetDuration} dakika (yaklaşık ${wordCount} kelime)
- Dil: ${languageText}

## Sunucu Bilgileri
- Erkek Sunucu: ${hostProperties.male}
- Kadın Sunucu: ${hostProperties.female}

## Format Kuralları
1. Her konuşmacının cümlesi yeni bir satırda başlamalı
2. Erkek sunucu için "Erkek:", kadın sunucu için "Kadın:" öneki kullan
3. Konuşma TAMAMEN ${targetDuration} dakikalık olacak şekilde hazırla
4. Diyalog doğal ve akıcı olmalı
5. Teknik terimleri gerektiğinde açıkla
6. Konuyu derinlemesine ele al ama anlaşılır kal
7. Sunucular arasında dengeli bir diyalog olsun
8. Podcast şöyle başlamalı:

Erkek: Merhaba değerli dinleyiciler, podcast yayınımıza hoş geldiniz...
Kadın: Bugün sizlerle çok önemli bir konuyu ele alacağız...

9. İçeriği tamamen kullanarak, özet geçmeden, sunucuların kişiliklerine uygun bir podcast diyaloğu oluştur.
`;
}

/**
 * Ham metni doğrudan podcast formatına dönüştürür
 */
function formatRawTextToPodcast(text: string, targetDuration: number): string {
  // PDF içeriği filtrelemesini kaldırdık
  // Artık tüm içerikler, PDF dahil, doğrudan işlenecek

  // Metni paragraf ve cümlelere ayır
  const paragraphs = text.split(/\n\s*\n/).filter(p => {
    const trimmed = p.trim();
    // İçeriksiz, çok kısa veya anlamsız karakterler içeren paragrafları filtrele
    return trimmed.length > 5 && !/^[\d\s.,:;]+$/.test(trimmed);
  });
  
  if (paragraphs.length === 0) {
    return getDefaultPodcastScript(targetDuration);
  }
  
  // Formatlanmış sonuç
  let result = '';
  
  // Giriş konuşması ekle
  result += 'Erkek: Merhaba değerli dinleyiciler, bugün sizlerle önemli bir konuyu ele alacağız.\n\n';
  result += 'Kadın: Evet, hemen konumuza geçelim.\n\n';
  
  // Dönüşüm parametreleri
  const targetWordCount = targetDuration * 150; // Dakika başına yaklaşık 150 kelime
  const maxOutputLength = Math.min(paragraphs.length * 2, Math.ceil(targetDuration / 2) * 10); // Satır sayısı sınırlaması
  
  // Ana içerik - dönüşümlü olarak erkek ve kadın konuşmaları
  let isErkek = true;
  let sentenceCount = 0;
  
  // Her paragrafı işle
  for (let i = 0; i < paragraphs.length && sentenceCount < maxOutputLength; i++) {
    const paragraph = paragraphs[i].trim();
    if (paragraph.length === 0) continue;
    
    // Paragrafı cümlelere ayır (daha gelişmiş cümle ayırma mantığı)
    const sentences = paragraph
      .replace(/([.!?])\s+/g, '$1|') // Noktalama işaretlerinden sonra boşluk varsa ayır
      .replace(/([.!?])([A-Z])/g, '$1|$2') // Noktalama işaretinden sonra büyük harf varsa ayır
      .split('|')
      .filter(s => s.trim().length > 0);
    
    for (let j = 0; j < sentences.length && sentenceCount < maxOutputLength; j++) {
      const sentence = sentences[j].trim();
      if (sentence.length === 0) continue;
      
      // Çok uzun cümleleri parçalara ayır
      if (sentence.length > 150) {
        const parts = splitLongSentence(sentence);
        for (const part of parts) {
          if (sentenceCount >= maxOutputLength) break;
          
          if (isErkek) {
            result += `Erkek: ${part}\n\n`;
          } else {
            result += `Kadın: ${part}\n\n`;
          }
          
          isErkek = !isErkek;
          sentenceCount++;
        }
      } else {
        if (isErkek) {
          result += `Erkek: ${sentence}\n\n`;
        } else {
          result += `Kadın: ${sentence}\n\n`;
        }
        
        isErkek = !isErkek;
        sentenceCount++;
      }
    }
  }
  
  // Kapanış cümlesi ekle
  result += 'Erkek: Bugünkü konumuzu burada noktalıyoruz.\n\n';
  result += 'Kadın: Bizi dinlediğiniz için teşekkür ederiz.';
  
  return result;
}

/**
 * Uzun cümleleri mantıklı parçalara ayırır
 */
function splitLongSentence(sentence: string): string[] {
  // Virgül, noktalı virgül veya bağlaçlardan böl
  const result: string[] = [];
  const parts = sentence.split(/([,;]|\sancak\s|\sfakat\s|\sile\s|\sveya\s|\sama\s|\sçünkü\s)/);
  
  let current = '';
  for (let i = 0; i < parts.length; i++) {
    current += parts[i];
    
    // Belirli bir uzunluğa ulaşınca veya bölünebilir bir nokta bulunca ayır
    if (current.length > 80 && (parts[i].match(/[,;]/) || i % 2 === 1)) {
      result.push(current.trim());
      current = '';
    }
  }
  
  // Kalan kısmı ekle
  if (current.trim().length > 0) {
    result.push(current.trim());
  }
  
  // Hiç bölünmediyse ve hala çok uzunsa, basitçe uzunluğa göre böl
  if (result.length === 0 && sentence.length > 150) {
    let s = sentence;
    while (s.length > 80) {
      const cutPoint = s.lastIndexOf(' ', 80);
      if (cutPoint === -1) break;
      
      result.push(s.substring(0, cutPoint).trim());
      s = s.substring(cutPoint).trim();
    }
    if (s.length > 0) {
      result.push(s);
    }
  }
  
  return result.length > 0 ? result : [sentence];
}

/**
 * Varsayılan bir podcast metni döndürür
 */
function getDefaultPodcastScript(duration: number): string {
  // Boş podcast metni döndür
  return '';
}

/**
 * URL içeriğinden podcast script'i oluşturur
 */
export async function generatePodcastFromUrl(
  url: string,
  targetDuration: number = 10,
  outputLanguage?: string,
  aiModel?: string
): Promise<string> {
  try {
    console.log(`URL'den podcast oluşturuluyor. Hedef süre: ${targetDuration} dakika, Model: ${aiModel || 'default'}`);
    
    // URL içeriğini çekmek için web scraping işlemi
    let webContent = '';

    try {
      // İçeriği çekmeye çalış
      console.log('Web içeriği çekiliyor:', url);
      
      // Basit proxy kullanarak CORS sorunlarını aşma
      const corsProxyUrl = 'https://api.allorigins.win/raw?url=';
      const response = await fetch(corsProxyUrl + encodeURIComponent(url));
      
      if (!response.ok) {
        throw new Error(`Web içeriği çekerken hata: ${response.status}`);
      }
      
      webContent = await response.text();
      console.log(`${webContent.length} karakter web içeriği alındı`);
      
      // HTML içeriğini temizleme - basit bir çözüm
      webContent = webContent.replace(/<[^>]*>/g, ' ')  // HTML etiketlerini kaldır
                            .replace(/\s+/g, ' ')      // Fazla boşlukları temizle
                            .trim();
      
      console.log('Web içeriği temizlendi ve işlemeye hazır');
    } 
    catch (fetchError) {
      console.error('Web içeriği çekme hatası:', fetchError);
      webContent = `Bu bir örnek web içeriğidir. URL (${url}) için gerçek içerik çekilemedi.`;
    }
    
    // Seçilen modele göre AI servisini kullan
    if (aiModel === 'openai' && process.env.NEXT_PUBLIC_OPENAI_API_KEY) {
      try {
        return await openaiService.generatePodcastDialog(webContent, { targetDuration, outputLanguage });
      } catch (error: any) {
        // OpenAI API hatası - kullanıcıya gösterilmek üzere
        console.error('OpenAI API hatası:', error);
        if (error.message && error.message.includes('maximum context length')) {
          throw new Error('Web sayfası çok büyük! OpenAI API işleyemedi. Başka bir sayfa URL\'si deneyin veya başka bir AI modeli seçin.');
        }
        throw error;
      }
    } 
    else if (aiModel === 'gemini' && process.env.NEXT_PUBLIC_GOOGLE_GEMINI_API_KEY) {
      try {
        return await geminiService.generatePodcastDialog(webContent, { targetDuration, outputLanguage });
      } catch (error: any) {
        // Gemini API hatası - kullanıcıya gösterilmek üzere
        console.error('Gemini API hatası:', error);
        if (error.message && error.message.includes('maximum input size')) {
          throw new Error('Web sayfası çok büyük! Gemini API işleyemedi. Başka bir sayfa URL\'si deneyin veya başka bir AI modeli seçin.');
        }
        throw error;
      }
    }
    // Diğer potansiyel modeller için
    else if (aiModel === 'grok' && process.env.NEXT_PUBLIC_GROK_API_KEY) {
      try {
        return await grokService.generatePodcastDialog(webContent, { targetDuration, outputLanguage });
      } catch (error: any) {
        console.error('Grok API hatası:', error);
        if (error.message && (error.message.includes('maximum') || error.message.includes('too large'))) {
          throw new Error('Web sayfası çok büyük! Grok API işleyemedi. Başka bir sayfa URL\'si deneyin veya başka bir AI modeli seçin.');
        }
        throw error;
      }
    }
    else if (aiModel === 'deepseek' && process.env.NEXT_PUBLIC_DEEPSEEK_API_KEY) {
      try {
        return await deepseekService.generatePodcastDialog(webContent, { targetDuration, outputLanguage });
      } catch (error: any) {
        console.error('DeepSeek API hatası:', error);
        if (error.message && (error.message.includes('maximum') || error.message.includes('too large'))) {
          throw new Error('Web sayfası çok büyük! DeepSeek API işleyemedi. Başka bir sayfa URL\'si deneyin veya başka bir AI modeli seçin.');
        }
        throw error;
      }
    }
    
    // Model belirtilmemişse veya belirtilen model için API anahtarı yoksa
    // Mevcut anahtarlara göre varsayılan bir model seç
    if (process.env.NEXT_PUBLIC_OPENAI_API_KEY) {
      return await openaiService.generatePodcastDialog(webContent, { targetDuration, outputLanguage });
    }
    else if (process.env.NEXT_PUBLIC_GOOGLE_GEMINI_API_KEY) {
      return await geminiService.generatePodcastDialog(webContent, { targetDuration, outputLanguage });
    }
    else if (process.env.NEXT_PUBLIC_GROK_API_KEY) {
      return await grokService.generatePodcastDialog(webContent, { targetDuration, outputLanguage });
    }
    else if (process.env.NEXT_PUBLIC_DEEPSEEK_API_KEY) {
      return await deepseekService.generatePodcastDialog(webContent, { targetDuration, outputLanguage });
    }
    
    // API anahtarı bulunamadıysa mock veri
    console.log('API anahtarı bulunamadı, mock script döndürülüyor');
    return getMockPodcastScript();
  } catch (error) {
    console.error('URL işlenirken hata oluştu:', error);
    throw error; // Hatayı yukarı ilet, kullanıcıya gösterilmesi için
  }
}

export interface Voice {
  id: string;
  name: string;
  gender: string;
  preview: string | null;
  description: string;
}

export interface VoiceSettings {
  speed: number;
  pitch: number;
  emphasis: number;
}

// API fonksiyonları
export async function getVoices(): Promise<Voice[]> {
  try {
    // Mock veri kontrolü
    const apiKey = process.env.NEXT_PUBLIC_ELEVENLABS_API_KEY;
    
    // API anahtarı olmadığında veya mock/geçersiz anahtar olduğunda mock veri döndür
    if (!apiKey || 
        apiKey === 'your-elevenlabs-api-key-here' ||
        apiKey === 'mock_elevenlabs_key') {
      console.log('ElevenLabs API anahtarı bulunamadı veya test anahtarı kullanılıyor, mock veriler yükleniyor...');
      return getMockVoices();
    }
    
    // Gerçek API çağrısı
    try {
      const voicesData = await elevenlabsService.getVoices();
      console.log('ElevenLabs API sesler başarıyla alındı:', voicesData.length);
      return voicesData;
    } catch (apiError) {
      console.error('ElevenLabs API çağrısı başarısız:', apiError);
      console.log('Mock sesler kullanılıyor...');
      return getMockVoices();
    }
  } catch (error) {
    console.error('Sesler alınamadı:', error);
    return getMockVoices();
  }
}

/**
 * Podcast ses dosyasını oluşturur
 */
export async function generatePodcast(
  text: string,
  maleVoiceId: string,
  femaleVoiceId: string,
  voiceSettings: VoiceSettings
): Promise<string> {
  try {
    // Podcast ses dosyasını oluştur
    if (process.env.NEXT_PUBLIC_ELEVENLABS_API_KEY && maleVoiceId && femaleVoiceId) {
      return await elevenlabsService.generatePodcastAudio(
        text,
        maleVoiceId,
        femaleVoiceId,
        voiceSettings
      );
    }
    
    // API anahtarı yoksa veya ses ID'leri belirtilmemişse mock veri
    return '/demo-audio.mp3';
  } catch (error) {
    console.error('Podcast oluşturulurken hata oluştu:', error);
    return '/demo-audio.mp3';
  }
}

/**
 * Ses önizleme URL'si oluşturur
 */
export async function getVoicePreview(voiceId: string): Promise<string> {
  try {
    // API anahtarı kontrolü
    const apiKey = process.env.NEXT_PUBLIC_ELEVENLABS_API_KEY;
    
    // API anahtarı olmadığında veya mock/geçersiz anahtar olduğunda mock veri döndür
    if (!apiKey || 
        apiKey === 'your-elevenlabs-api-key-here' ||
        apiKey === 'mock_elevenlabs_key') {
      console.log('ElevenLabs API önizleme - API anahtarı bulunamadı veya test anahtarı kullanılıyor, mock audio döndürülüyor...');
      return '/default-audio.mp3';
    }
    
    // Ses önizleme
    try {
      return await elevenlabsService.generateVoicePreview(voiceId);
    } catch (previewError) {
      console.error('Ses önizleme servisi hatası:', previewError);
      return '/default-audio.mp3';
    }
  } catch (error) {
    console.error('Ses önizleme oluşturulurken hata oluştu:', error);
    return '/default-audio.mp3';
  }
}

// Mock veri fonksiyonları
function getMockVoices(): Voice[] {
  return [
    // Erkek sesler
    { id: 'male-voice-1', name: 'Ahmet', gender: 'Erkek', preview: null, description: 'Derin ve profesyonel erkek sesi' },
    { id: 'male-voice-2', name: 'Mehmet', gender: 'Erkek', preview: null, description: 'Genç ve enerjik erkek sesi' },
    { id: 'male-voice-3', name: 'Ali', gender: 'Erkek', preview: null, description: 'Olgun ve sakin erkek sesi' },
    { id: 'male-voice-4', name: 'Mustafa', gender: 'Erkek', preview: null, description: 'Güçlü ve otoriter erkek sesi' },
    { id: 'male-voice-5', name: 'Kemal', gender: 'Erkek', preview: null, description: 'Samimi ve sıcak erkek sesi' },
    
    // Kadın sesler
    { id: 'female-voice-1', name: 'Ayşe', gender: 'Kadın', preview: null, description: 'Profesyonel ve net kadın sesi' },
    { id: 'female-voice-2', name: 'Fatma', gender: 'Kadın', preview: null, description: 'Genç ve dinamik kadın sesi' },
    { id: 'female-voice-3', name: 'Zeynep', gender: 'Kadın', preview: null, description: 'Sıcak ve samimi kadın sesi' },
    { id: 'female-voice-4', name: 'Elif', gender: 'Kadın', preview: null, description: 'Sakin ve rahatlatıcı kadın sesi' },
    { id: 'female-voice-5', name: 'Melis', gender: 'Kadın', preview: null, description: 'Enerjik ve neşeli kadın sesi' },
  ];
}

/**
 * Podcast dialog (konuşma metni) oluşturur
 */
export async function generatePodcastDialog(
  topic: string,
  duration: number,
  notes: string = '',
  languagePreference: 'turkish' | 'english' = 'turkish'
): Promise<string> {
  try {
    console.log('Podcast senaryosu oluşturuluyor...');
    console.log('Konu:', topic);
    console.log('Süre:', duration, 'dakika');
    
    // API anahtarını ve URL'i kontrol et
    const openaiApiKey = process.env.NEXT_PUBLIC_OPENAI_API_KEY;
    const openaiApiUrl = process.env.NEXT_PUBLIC_OPENAI_API_URL;
    
    if (!openaiApiKey || openaiApiKey === 'your-openai-api-key-here') {
      throw new Error('OpenAI API anahtarı bulunamadı veya geçersiz');
    }
    
    if (!openaiApiUrl) {
      throw new Error('OpenAI API URL tanımlanmamış');
    }
    
    const promptText = generateScriptPrompt(topic, duration, notes, languagePreference);
    
    console.log('OpenAI API ile podcast senaryosu oluşturuluyor...');
    
    // OpenAI API isteği
    const response = await fetch(`${openaiApiUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${openaiApiKey}`
      },
      body: JSON.stringify({
        model: 'gpt-3.5-turbo',
        messages: [
          {
            role: 'system',
            content: 'Sen profesyonel bir podcast yazarısın. Verilen konuda, belirtilen sürede okunabilecek bir podcast senaryosu yazacaksın. Metin "Erkek:" prefiksi ile başlayan satırlar halinde formatlanmalı. Bir radyo programı gibi doğal ve akıcı bir konuşma tonu kullan.'
          },
          {
            role: 'user',
            content: promptText
          }
        ],
        temperature: 0.7,
        max_tokens: 4000
      })
    });
    
    if (!response.ok) {
      const error = await response.text();
      console.error('OpenAI API hatası:', error);
      throw new Error(`OpenAI API hatası: ${response.status} "${error}"`);
    }
    
    const data = await response.json();
    return data.choices[0].message.content.trim();
  } catch (error) {
    console.error('Podcast senaryosu oluşturma hatası:', error);
    throw error;
  }
}

/**
 * Podcast senaryosu prompt'unu oluştur
 */
function generateScriptPrompt(
  topic: string, 
  duration: number, 
  notes: string = '',
  languagePreference: 'turkish' | 'english' = 'turkish'
): string {
  const language = languagePreference === 'english' ? 'İngilizce' : 'Türkçe';
  const wordCount = Math.round(duration * 150); // Dakika başına yaklaşık 150 kelime
  
  let prompt = `
Konu: ${topic}
Süre: ${duration} dakika (yaklaşık ${wordCount} kelime)
Dil: ${language}
Format: Podcast senaryo metninin her satırı "Erkek:" ile başlamalı.

${notes ? `Ek bilgiler: ${notes}\n` : ''}

Lütfen verilen konuda, tek bir erkek konuşmacı için profesyonel bir podcast metni oluştur. 
Metin yaklaşık ${duration} dakika okuma süresine sahip olmalı ve her cümlenin başında "Erkek:" etiketi bulunmalı.
Podcast, hedef kitle için cazip, bilgilendirici ve ilgi çekici olmalı.

Podcast metni şöyle başlamalı:

Erkek: Merhaba değerli dinleyiciler...
`;

  return prompt;
} 