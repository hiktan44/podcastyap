// API Servisleri
import * as openaiService from './openai';
import * as geminiService from './gemini';
import * as elevenlabsService from './elevenlabs';
import * as geminiTts from './gemini-tts';
import * as deepseekService from './deepseek';
import * as grokService from './grok';
import { DocumentReadError, extractDocumentText } from './document-text';
import { requestPodcastDialog, type DialogProvider } from './dialog-client';

// Bu dosyada hiçbir sağlayıcı API anahtarı YOK. Model çağrıları servis dosyaları üzerinden
// kendi sunucu uçlarımıza gider; burada yalnız gizli olmayan açık/kapalı bayrakları okunur.

export interface RequestResult {
  success: boolean;
  message?: string;
  audioUrl?: string;
  dialog?: string;
  voices?: Voice[];
  sessionId?: string;
  [key: string]: unknown;
}

/** Seçilen model açıksa onu, değilse açık olan ilk modeli döner; hiçbiri açık değilse null. */
function pickDialogProvider(aiModel?: string): DialogProvider | null {
  const enabled: Record<DialogProvider, boolean> = {
    gemini: geminiService.isGeminiEnabled(),
    openai: openaiService.isOpenAIEnabled(),
    grok: grokService.isGrokEnabled(),
    deepseek: deepseekService.isDeepSeekEnabled(),
  };
  if (aiModel && aiModel in enabled && enabled[aiModel as DialogProvider]) return aiModel as DialogProvider;
  return (Object.keys(enabled) as DialogProvider[]).find((provider) => enabled[provider]) ?? null;
}

/**
 * Kaynak metni podcast diyaloğuna çevirir. Yapay zekâ hata verirse hata olduğu gibi fırlatılır:
 * önceden sessizce "doğrudan biçimlendirme"ye düşülüyor, kullanıcı ham metni okuyan bozuk bir
 * senaryo görüyor ve asıl nedeni (kota, oturum, bağlantı) öğrenemiyordu.
 */
export async function generatePodcastFromText(
  text: string,
  targetDuration: number,
  outputLanguage?: string,
  aiModel?: string
): Promise<string> {
  if (!text || text.trim().length < 50) {
    throw new Error('İçerik çok kısa. En az birkaç cümlelik bir metin gerekli.');
  }
  const provider = aiModel === 'none' ? null : pickDialogProvider(aiModel);
  if (!provider) {
    // "Direkt Formatlama" ya da açık model yok: yapay zekâ kullanmadan metni diyaloğa böl.
    return formatRawTextToPodcast(text, targetDuration);
  }
  const script = await requestPodcastDialog(provider, text, { targetDuration, outputLanguage });
  if (!script || script.trim().length < 50) {
    throw new Error('Yapay zekâ boş yanıt döndü. Lütfen tekrar dene.');
  }
  return script;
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
  if (!files || files.length === 0) {
    throw new Error('Hiç dosya yüklenmedi');
  }

  // Dosyaları işle ve içeriklerini oku
  const fileContents: string[] = [];
  const readErrors: string[] = [];
  for (let i = 0; i < files.length; i++) {
    const file = files[i];
    try {
      // PDF ve Word (.docx) ikili biçimlerdir: metin, biçime göre ayrıştırılarak çıkarılır.
      fileContents.push(await extractDocumentText(file));
    } catch (fileError) {
      console.error(`Dosya okuma hatası (${file.name}):`, fileError);
      readErrors.push(fileError instanceof DocumentReadError ? fileError.message : `${file.name} dosyası okunamadı.`);
    }
  }

  // Hiçbir dosya okunamadıysa nedenini kullanıcıya göster
  if (fileContents.length === 0) {
    throw new DocumentReadError(readErrors.join(' ') || 'Okunabilen dosya bulunamadı veya dosyalar boş.');
  }

  const combinedText = fileContents.join('\n\n');
  if (combinedText.trim().length < 50) {
    throw new DocumentReadError('Dosya içeriği çok kısa veya boş.');
  }
  return generatePodcastFromText(combinedText, targetDuration, outputLanguage, aiModel);
}

/**
 * Ham metni doğrudan podcast formatına dönüştürür
 */
function formatRawTextToPodcast(text: string, targetDuration: number): string {
  // PDF içeriği filtrelemesini kaldırdık
  // Artık tüm içerikler, PDF dahil, doğrudan işlenecek

  // Metni paragraf ve cümlelere ayır. Web sayfası metninde paragraflar tek satır sonuyla ayrılır;
  // boş satırla bölünce yalnız birkaç paragraf çıkıyorsa satır satır bölünür.
  const isContent = (p: string) => {
    const trimmed = p.trim();
    // İçeriksiz, çok kısa veya anlamsız karakterler içeren paragrafları filtrele
    return trimmed.length > 5 && !/^[\d\s.,:;]+$/.test(trimmed);
  };
  let paragraphs = text.split(/\n\s*\n/).filter(isContent);
  if (paragraphs.length < 4) {
    const byLine = text.split(/\n+/).filter(isContent);
    if (byLine.length > paragraphs.length) paragraphs = byLine;
  }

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

/** Web sayfası alınamadığında kullanıcıya gösterilecek hata. */
export class WebContentError extends Error {
  constructor(message: string, readonly loginRequired = false) {
    super(message);
  }
}

/** Sunucunun okuduğu web sayfası (bkz. /api/web-content). */
export interface WebContent {
  url: string;
  title: string;
  text: string;
  /** Okunan sayfa sayısı (ana sayfa + aynı siteden ek sayfalar). */
  pages: number;
}

/**
 * Web sayfasının (gerekirse aynı siteden birkaç sayfanın) okunabilir metnini sunucudan alır.
 * Çekilemezse hata fırlatılır: uydurma bir metin podcast'e dönüşmesin.
 */
export async function fetchWebContent(url: string): Promise<WebContent> {
  const response = await fetch('/api/web-content', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ url }),
  });
  const page = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new WebContentError(page?.error || `Web sayfası alınamadı (${response.status}).`, Boolean(page?.loginRequired));
  }
  return {
    url: typeof page.url === 'string' ? page.url : url,
    title: typeof page.title === 'string' ? page.title : '',
    text: typeof page.text === 'string' ? page.text : '',
    pages: Number(page.pages) > 0 ? Number(page.pages) : 1,
  };
}

/**
 * URL içeriğinden podcast script'i oluşturur
 */
export async function generatePodcastFromUrl(
  url: string,
  targetDuration: number = 10,
  outputLanguage?: string,
  aiModel?: string,
  onPage?: (page: WebContent) => void
): Promise<string> {
  const page = await fetchWebContent(url);
  onPage?.(page);
  const webContent = [page.title, page.text].filter(Boolean).join('\n\n');
  return generatePodcastFromText(webContent, targetDuration, outputLanguage, aiModel);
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
  if (geminiTts.isGeminiTtsEnabled()) {
    return geminiTts.getGeminiVoices();
  }
  try {
    // Seslendirme kapalıysa mock veri döndür
    if (!elevenlabsService.isElevenLabsEnabled()) {
      console.log('ElevenLabs seslendirmesi kapalı, mock veriler yükleniyor...');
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
    if (elevenlabsService.isElevenLabsEnabled() && maleVoiceId && femaleVoiceId) {
      return await elevenlabsService.generatePodcastAudio(
        text,
        maleVoiceId,
        femaleVoiceId,
        voiceSettings
      );
    }
    
    // Seslendirme kapalıysa veya ses ID'leri belirtilmemişse mock veri
    return '/demo-audio.mp3';
  } catch (error) {
    console.error('Podcast oluşturulurken hata oluştu:', error);
    return '/demo-audio.mp3';
  }
}

/** Ses örneği alınamadığında kullanıcıya gösterilecek hata; `loginRequired` giriş gerektiğini belirtir. */
export class VoicePreviewError extends Error {
  constructor(message: string, readonly loginRequired = false) {
    super(message);
  }
}

/**
 * Seçilen sesin kısa örneğini üretir; çalınabilir adres döner.
 * Örnek alınamazsa hata fırlatır. Önceden hata durumunda sessizce hazır bir müzik dosyası
 * (/default-audio.mp3) dönüyordu; kullanıcı ses örneği yerine müzik duyuyor, neden gizleniyordu.
 */
export async function getVoicePreview(voiceId: string): Promise<string> {
  try {
    if (geminiTts.isGeminiTtsEnabled()) {
      return await geminiTts.generateGeminiVoicePreview(voiceId);
    }
    if (!elevenlabsService.isElevenLabsEnabled()) {
      throw new VoicePreviewError('Ses örnekleri bu kurulumda kapalı.');
    }
    const url = await elevenlabsService.generateVoicePreview(voiceId);
    if (!url || url === '/default-audio.mp3') {
      throw new VoicePreviewError('Ses örneği şu an oluşturulamadı.');
    }
    return url;
  } catch (previewError) {
    if (previewError instanceof VoicePreviewError) throw previewError;
    console.error('Ses önizleme hatası:', previewError);
    const loginRequired = (previewError as { loginRequired?: boolean } | null)?.loginRequired === true;
    throw new VoicePreviewError(
      previewError instanceof Error && previewError.message ? previewError.message : 'Ses örneği şu an oluşturulamadı.',
      loginRequired,
    );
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
