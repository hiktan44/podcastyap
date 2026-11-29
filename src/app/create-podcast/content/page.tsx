'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { FileText, ArrowRight, ArrowLeft, Upload, Globe, FileEdit, Loader } from 'lucide-react'
import { usePodcastContext } from '@/context/PodcastContext'
import { FileUpload } from '@/components/FileUpload'
import { generatePodcastFromFiles, generatePodcastFromUrl } from '@/services/api'
import { normalizeWebUrl, WEB_URL_ERROR } from '@/lib/web-url'
import { isGeminiEnabled } from '@/services/gemini'
import { isOpenAIEnabled } from '@/services/openai'
import { isGrokEnabled } from '@/services/grok'
import { isDeepSeekEnabled } from '@/services/deepseek'

// Yalnız sunucuda anahtarı tanımlı olan (NEXT_PUBLIC_*_ENABLED=true) modeller listelenir.
// Bayraklar derleme anında pakete gömülür; değiştirince yeniden derleme gerekir.
// "Direkt Formatlama" API kullanmadığı için her zaman görünür.
const AI_MODELS = [
  { id: 'gemini', name: 'Google Gemini 4 Hydrogen', description: 'Google\'ın en güncel Gemini 4 Hydrogen yapay zeka modeli', active: isGeminiEnabled() },
  { id: 'openai', name: 'OpenAI GPT-4', description: 'GPT-4 yapay zeka modeli', active: isOpenAIEnabled() },
  { id: 'none', name: 'Direkt Formatlama', description: 'API olmadan doğrudan PDF içeriğini işle', active: true },
  { id: 'grok', name: 'Grok 3', description: 'X\'in (Twitter) yapay zeka modeli', active: isGrokEnabled() },
  { id: 'deepseek', name: 'DeepSeek', description: 'DeepSeek yapay zeka modeli', active: isDeepSeekEnabled() },
].filter((model) => model.active)

// Kayıtlı seçim artık listede değilse (ör. model kapatıldıysa) ilk açık modele düş.
const initialModelId = (saved?: string) =>
  saved && AI_MODELS.some((model) => model.id === saved) ? saved : AI_MODELS[0].id

const OUTPUT_LANGUAGES = [
  { id: 'tr', name: 'Türkçe' },
  { id: 'en', name: 'İngilizce' },
  { id: 'de', name: 'Almanca' },
  { id: 'fr', name: 'Fransızca' },
  { id: 'es', name: 'İspanyolca' },
  { id: 'it', name: 'İtalyanca' },
  { id: 'ru', name: 'Rusça' },
  { id: 'zh', name: 'Çince' },
  { id: 'ja', name: 'Japonca' },
  { id: 'ar', name: 'Arapça' },
]

// Mock podcast script
const getMockPodcastScript = () => {
  return '';
};

export default function ContentPage() {
  const router = useRouter()
  const { state, setContentSource, setAIModel, setPodcastText } = usePodcastContext()
  
  const [activeTab, setActiveTab] = useState<'file' | 'url' | 'text'>(state.contentSource.type || 'text')
  const [fileList, setFileList] = useState<FileList | null>(state.contentSource.files || null)
  const [url, setUrl] = useState<string>(state.contentSource.url || '')
  const [text, setText] = useState<string>(state.contentSource.text || '')
  const [selectedModel, setSelectedModel] = useState<string>(initialModelId(state.aiModel))
  const [outputLanguage, setOutputLanguage] = useState<string>('tr')
  const [processing, setProcessing] = useState(false)
  const [progress, setProgress] = useState(0)
  const [statusMessage, setStatusMessage] = useState<string>('')
  const [urlError, setUrlError] = useState<string | null>(null)

  const handleBackClick = () => {
    router.push('/create-podcast/settings')
  }

  // "postaist.com" ya da "www.postaist.com" da kabul edilir; şema yoksa https:// eklenir.
  const validateUrl = (value: string): string | null => {
    const normalized = normalizeWebUrl(value)
    setUrlError(normalized ? null : WEB_URL_ERROR)
    return normalized
  }

  const handleFileUpload = (files: FileList) => {
    setFileList(files)
  }

  const hasContent = () => {
    if (activeTab === 'file' && fileList && fileList.length > 0) return true
    if (activeTab === 'url' && url.trim() !== '') return true
    if (activeTab === 'text' && text.trim() !== '') return true
    return false
  }

  const handleGenerateClick = async () => {
    if (!hasContent()) return

    try {
      setProcessing(true)
      setProgress(10)
      setStatusMessage('İçerik hazırlanıyor...')
      console.log('İçerik hazırlanıyor... Tip:', activeTab);

      // Content source'u kaydet
      const contentSource = {
        type: activeTab,
        files: activeTab === 'file' ? fileList : null,
        url: activeTab === 'url' ? url : '',
        text: activeTab === 'text' ? text : ''
      };
      
      console.log('Content source kaydediliyor:', contentSource.type);
      setContentSource(contentSource)
      setAIModel(selectedModel)
      setProgress(25)
      setStatusMessage('İçerik analiz ediliyor...')

      // İçeriği işle ve podcast metnini oluştur
      let podcastScript = ''
      
      if (activeTab === 'file' && fileList) {
        setProgress(30)
        setStatusMessage('Dosya içeriği işleniyor...')
        console.log('Dosya işleme başlıyor...');
        
        try {
          // PDF kontrolünü kaldırıyoruz, doğrudan işleme gönderiyoruz
          podcastScript = await generatePodcastFromFiles(fileList, state.duration, outputLanguage, selectedModel);
          console.log('Dosya işleme tamamlandı, script uzunluğu:', podcastScript.length);
          setProgress(70);
        } catch (error) {
          console.error('Dosya işleme hatası:', error);
          throw error;
        }
      } else if (activeTab === 'url') {
        const normalizedUrl = validateUrl(url)
        if (!normalizedUrl) {
          setProcessing(false)
          setProgress(0)
          return
        }
        setUrl(normalizedUrl)
        setProgress(30)
        setStatusMessage('Web içeriği alınıyor...')
        console.log('URL işleme başlıyor:', normalizedUrl);
        podcastScript = await generatePodcastFromUrl(normalizedUrl, state.duration, outputLanguage, selectedModel)
        console.log('URL işleme tamamlandı, script uzunluğu:', podcastScript.length);
        setProgress(70)
      } else {
        // Text girdisi için diyalog oluştur
        setProgress(30)
        setStatusMessage('Metin işleniyor...')
        console.log('Metin işleme başlıyor, uzunluk:', text.length);
        
        try {
          // Hangi AI modelini kullanacağını seç
          if (selectedModel === 'openai' && isOpenAIEnabled()) {
            console.log('OpenAI modeli ile işleniyor...');
            const OpenAI = await import('@/services/openai');
            podcastScript = await OpenAI.generatePodcastDialog(text, { targetDuration: state.duration, outputLanguage });
            
            // OpenAI'dan boş yanıt geldiyse bildir
            if (!podcastScript || podcastScript.trim() === '') {
              console.warn('OpenAI boş yanıt döndü, direk formatlamaya geçiliyor...');
              podcastScript = formatTextToPodcast(text, state.duration);
            }
          } 
          else if (selectedModel === 'gemini' && isGeminiEnabled()) {
            console.log('Gemini modeli ile işleniyor...');
            const Gemini = await import('@/services/gemini');
            podcastScript = await Gemini.generatePodcastDialog(text, { targetDuration: state.duration, outputLanguage });
            
            // Gemini'den boş yanıt geldiyse bildir
            if (!podcastScript || podcastScript.trim() === '') {
              console.warn('Gemini boş yanıt döndü, direk formatlamaya geçiliyor...');
              podcastScript = formatTextToPodcast(text, state.duration);
            }
          }
          // Diğer potansiyel AI modelleri için
          // else if (selectedModel === 'grok') { ... }
          // else if (selectedModel === 'deepseek') { ... }
          
          // Varsayılan olarak açık olan modele göre seç
          else if (isGeminiEnabled()) {
            console.log('Varsayılan Gemini modeli ile işleniyor...');
            const Gemini = await import('@/services/gemini');
            podcastScript = await Gemini.generatePodcastDialog(text, { targetDuration: state.duration, outputLanguage });
            
            // Gemini'den boş yanıt geldiyse bildir
            if (!podcastScript || podcastScript.trim() === '') {
              console.warn('Gemini boş yanıt döndü, direk formatlamaya geçiliyor...');
              podcastScript = formatTextToPodcast(text, state.duration);
            }
          }
          else if (isOpenAIEnabled()) {
            console.log('Varsayılan OpenAI modeli ile işleniyor...');
            const OpenAI = await import('@/services/openai');
            podcastScript = await OpenAI.generatePodcastDialog(text, { targetDuration: state.duration, outputLanguage });
            
            // OpenAI'dan boş yanıt geldiyse bildir
            if (!podcastScript || podcastScript.trim() === '') {
              console.warn('OpenAI boş yanıt döndü, direk formatlamaya geçiliyor...');
              podcastScript = formatTextToPodcast(text, state.duration);
            }
          }
          else {
            // Açık model yok, direk formatlama yap
            console.log('Açık model bulunamadı, direk formatlama yapılıyor...');
            // Metin içeriğini formatla
            if (text && text.trim().length > 0) {
              console.log('Metin formatlanıyor...');
              podcastScript = formatTextToPodcast(text, state.duration);
            } else {
              console.warn('Metin içeriği bulunamadı!');
              throw new Error('Metin içeriği bulunamadı');
            }
          }
        } catch (error) {
          console.error('Metin işleme hatası:', error);
          // Hata durumunda metni doğrudan formatla
          console.log('Hata nedeniyle metin doğrudan formatlanıyor...');
          if (text && text.trim().length > 0) {
            podcastScript = formatTextToPodcast(text, state.duration);
          } else {
            throw new Error('Metin içeriği bulunamadı');
          }
        }
        
        console.log('Metin işleme tamamlandı, script uzunluğu:', podcastScript ? podcastScript.length : 0);
        setProgress(70);
      }
      
      // Script boşsa hata göster
      if (!podcastScript || podcastScript.trim().length === 0) {
        throw new Error('Podcast metni oluşturulamadı. Lütfen farklı bir içerik veya model deneyin.');
      }
      
      setProgress(80)
      setStatusMessage('Podcast metni hazırlanıyor...')
      // Podcast metnini context'e kaydet
      console.log('Podcast metni context\'e kaydediliyor...');
      setPodcastText(podcastScript)
      
      setProgress(90)
      setStatusMessage('Yönlendiriliyor...')
      // Sonuç sayfasına yönlendir
      console.log('Script sayfasına yönlendiriliyor...');
      router.push('/create-podcast/script')
      
    } catch (error) {
      console.error('İçerik işleme hatası:', error)
      
      // Daha açıklayıcı hata mesajları
      let errorMessage = 'Bilinmeyen hata';
      
      if (error instanceof Error) {
        errorMessage = error.message;
        
        // Özel hata mesajları
        if (errorMessage.includes('API key')) {
          errorMessage = 'API anahtarı bulunamadı veya geçersiz. Lütfen ayarlarınızı kontrol edin.';
        } else if (errorMessage.includes('Podcast metni oluşturulamadı')) {
          errorMessage = `İçerik işlenemedi. Lütfen ${selectedModel === 'openai' ? 'farklı bir model veya' : ''} daha kısa bir metin deneyin.`;
        }
      }
      
      alert(`İçerik işlenirken bir hata oluştu: ${errorMessage}`);
    } finally {
      setProcessing(false)
      setProgress(0)
      setStatusMessage('')
    }
  }

  // Metin formatla fonksiyonu
  const formatTextToPodcast = (text: string, duration: number): string => {
    // Metni paragraf ve cümlelere ayır
    const paragraphs = text.split(/\n\s*\n/).filter(p => {
      const trimmed = p.trim();
      // İçeriksiz, çok kısa veya anlamsız karakterler içeren paragrafları filtrele
      return trimmed.length > 5 && !/^[\d\s.,:;]+$/.test(trimmed);
    });
    
    if (paragraphs.length === 0) {
      return 'Erkek: Bu içerik işlenemedi. Lütfen farklı bir içerik veya format deneyin.';
    }
    
    // Formatlanmış sonuç
    let result = '';
    
    // Giriş cümleleri ekle
    result += 'Erkek: Merhaba değerli dinleyiciler, bugün sizlerle önemli bir konuyu ele alacağız.\n\n';
    result += 'Kadın: Evet, hemen konumuza geçelim.\n\n';
    
    // Dönüşüm parametreleri
    const maxOutputLength = Math.min(paragraphs.length * 2, Math.ceil(duration / 2) * 10); // Satır sayısı sınırlaması
    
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
    
    return result || 'Erkek: Bu içerik işlenemedi. Lütfen farklı bir içerik veya format deneyin.';
  };
  
  /**
   * Uzun cümleleri mantıklı parçalara ayırır
   */
  const splitLongSentence = (sentence: string): string[] => {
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
  };

  // İlerleme göstergesi bileşeni
  const ProgressBar = () => {
    if (!processing) return null;
    
    return (
      <div className="fixed inset-0 bg-black/50 flex flex-col items-center justify-center z-50">
        <div className="bg-secondary p-8 rounded-lg w-full max-w-md">
          <div className="flex items-center justify-center mb-6">
            <Loader size={40} className="animate-spin text-primary" />
          </div>
          <h3 className="text-xl font-medium text-center mb-4">İçerik İşleniyor</h3>
          <p className="text-gray-300 text-center mb-6">{statusMessage}</p>
          <div className="w-full bg-gray-700 h-2 rounded-full overflow-hidden">
            <div 
              className="bg-primary h-full transition-all duration-300 ease-out"
              style={{ width: `${progress}%` }}
            ></div>
          </div>
          <p className="text-gray-400 text-sm text-center mt-2">
            %{progress} tamamlandı
          </p>
        </div>
      </div>
    );
  };

  return (
    <div className="max-w-4xl mx-auto">
      {/* İlerleme çubuğu */}
      <ProgressBar />
      
      <div className="flex items-center justify-between mb-8">
        <h1 className="text-3xl font-bold">İçerik Yükleme</h1>
        <div className="flex items-center text-gray-400">
          <FileText className="mr-2" size={18} />
          <span>Adım 4/6</span>
        </div>
      </div>

      <div className="bg-secondary rounded-lg p-6 mb-8">
        <h2 className="text-xl font-medium mb-2">Podcast'inizin içeriğini belirleyin</h2>
        <p className="text-gray-300 mb-6">
          Dosya yükleyin, web sitesi URL'si girin veya metin yazın. 
          Yapay zeka, bu içeriği podcast diyaloğuna dönüştürecektir.
        </p>

        <div className="space-y-6">
          {/* İçerik Kaynağı Seçimi */}
          <div>
            <div className="border-b border-gray-700 mb-6">
              <div className="flex -mb-px">
                <button
                  onClick={() => setActiveTab('file')}
                  className={`mr-2 py-2 px-4 ${
                    activeTab === 'file' ? 'border-b-2 border-primary text-primary' : 'text-gray-400 hover:text-white'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <Upload size={16} />
                    <span>Dosya Yükle</span>
                  </div>
                </button>
                <button
                  onClick={() => setActiveTab('url')}
                  className={`mr-2 py-2 px-4 ${
                    activeTab === 'url' ? 'border-b-2 border-primary text-primary' : 'text-gray-400 hover:text-white'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <Globe size={16} />
                    <span>Web Sayfası</span>
                  </div>
                </button>
                <button
                  onClick={() => setActiveTab('text')}
                  className={`py-2 px-4 ${
                    activeTab === 'text' ? 'border-b-2 border-primary text-primary' : 'text-gray-400 hover:text-white'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <FileEdit size={16} />
                    <span>Metin Gir</span>
                  </div>
                </button>
              </div>
            </div>

            {/* İçerik Alanı: Dosya Yükleme */}
            {activeTab === 'file' && (
              <div className="space-y-4">
                <FileUpload onUpload={handleFileUpload} />
                
                {/* AI Model Seçimi */}
                <div className="mt-6">
                  <h3 className="text-lg font-medium mb-2">AI Model Seçimi</h3>
                  <p className="text-sm text-gray-400 mb-4">
                    Dosya içeriğini işlemek için hangi yapay zeka modelini kullanmak istersiniz?
                  </p>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {AI_MODELS.map(model => (
                      <div
                        key={model.id}
                        onClick={() => setSelectedModel(model.id)}
                        className={`cursor-pointer p-4 rounded-lg border ${
                          selectedModel === model.id
                            ? 'border-primary bg-primary/10'
                            : 'border-gray-700 hover:border-gray-500'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-medium">{model.name}</span>
                          {selectedModel === model.id && (
                            <div className="w-4 h-4 bg-primary rounded-full" />
                          )}
                        </div>
                        <p className="text-sm text-gray-400 mt-1">{model.description}</p>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Çıktı Dili Seçimi */}
                <div className="mt-4">
                  <h3 className="text-lg font-medium mb-2">Çıktı Dili</h3>
                  <select 
                    value={outputLanguage}
                    onChange={(e) => setOutputLanguage(e.target.value)}
                    className="w-full p-2 bg-gray-800 border border-gray-700 rounded-lg"
                  >
                    {OUTPUT_LANGUAGES.map(lang => (
                      <option key={lang.id} value={lang.id}>{lang.name}</option>
                    ))}
                  </select>
                </div>
              </div>
            )}

            {/* İçerik Alanı: URL Girişi */}
            {activeTab === 'url' && (
              <div className="space-y-4">
                <p className="text-sm text-gray-400">
                  Bir web sayfasının adresini girin (ör. postaist.com ya da postaist.com/blog). İçerik otomatik olarak çekilecek ve podcast metnine dönüştürülecektir.
                </p>
                <div className="flex-1">
                  <input
                    type="text"
                    inputMode="url"
                    autoCapitalize="none"
                    autoCorrect="off"
                    spellCheck={false}
                    aria-label="Web sayfası adresi"
                    value={url}
                    onChange={(e) => {
                      setUrl(e.target.value)
                      if (urlError) validateUrl(e.target.value)
                    }}
                    onBlur={() => {
                      // Alandan çıkınca adresi tamamlanmış haliyle göster (ör. https://postaist.com/).
                      const normalized = url.trim() ? validateUrl(url) : null
                      if (normalized) setUrl(normalized)
                    }}
                    className="w-full p-3 bg-gray-800/50 border border-gray-700 rounded-lg"
                    placeholder="postaist.com/blog"
                  />
                  {urlError && <p className="text-red-500 mt-1 text-sm">{urlError}</p>}
                </div>
                
                {/* AI Model Seçimi */}
                <div className="mt-6">
                  <h3 className="text-lg font-medium mb-2">AI Model Seçimi</h3>
                  <p className="text-sm text-gray-400 mb-4">
                    URL içeriğini podcast metnine dönüştürmek için hangi yapay zeka modelini kullanmak istersiniz?
                  </p>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {AI_MODELS.map(model => (
                      <div
                        key={model.id}
                        onClick={() => setSelectedModel(model.id)}
                        className={`cursor-pointer p-4 rounded-lg border ${
                          selectedModel === model.id
                            ? 'border-primary bg-primary/10'
                            : 'border-gray-700 hover:border-gray-500'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-medium">{model.name}</span>
                          {selectedModel === model.id && (
                            <div className="w-4 h-4 bg-primary rounded-full" />
                          )}
                        </div>
                        <p className="text-sm text-gray-400 mt-1">{model.description}</p>
                      </div>
                    ))}
                  </div>
                </div>
                
                {/* Çıktı Dili Seçimi */}
                <div className="mt-4">
                  <h3 className="text-lg font-medium mb-2">Çıktı Dili</h3>
                  <select 
                    value={outputLanguage}
                    onChange={(e) => setOutputLanguage(e.target.value)}
                    className="w-full p-2 bg-gray-800 border border-gray-700 rounded-lg"
                  >
                    {OUTPUT_LANGUAGES.map(lang => (
                      <option key={lang.id} value={lang.id}>{lang.name}</option>
                    ))}
                  </select>
                </div>
              </div>
            )}

            {/* İçerik Alanı: Metin Girişi */}
            {activeTab === 'text' && (
              <div className="space-y-4">
                <p className="text-sm text-gray-400">
                  Podcast'e dönüştürmek istediğiniz metni girin. Bu metin, bir erkek ve bir kadın sunucu arasında geçen diyaloğa dönüştürülecektir.
                </p>
                
                <textarea 
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  rows={10}
                  className="w-full p-3 bg-gray-800/50 border border-gray-700 rounded-lg"
                  placeholder="Podcast'e dönüştürmek istediğiniz metni buraya yazın..."
                ></textarea>
                
                {/* AI Model Seçimi */}
                <div className="mt-6">
                  <h3 className="text-lg font-medium mb-2">AI Model Seçimi</h3>
                  <p className="text-sm text-gray-400 mb-4">
                    Metni podcast diyaloğuna dönüştürmek için hangi yapay zeka modelini kullanmak istersiniz?
                  </p>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {AI_MODELS.map(model => (
                      <div
                        key={model.id}
                        onClick={() => setSelectedModel(model.id)}
                        className={`cursor-pointer p-4 rounded-lg border ${
                          selectedModel === model.id
                            ? 'border-primary bg-primary/10'
                            : 'border-gray-700 hover:border-gray-500'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-medium">{model.name}</span>
                          {selectedModel === model.id && (
                            <div className="w-4 h-4 bg-primary rounded-full" />
                          )}
                        </div>
                        <p className="text-sm text-gray-400 mt-1">{model.description}</p>
                      </div>
                    ))}
                  </div>
                </div>
                
                {/* Çıktı Dili Seçimi */}
                <div className="mt-4">
                  <h3 className="text-lg font-medium mb-2">Çıktı Dili</h3>
                  <select 
                    value={outputLanguage}
                    onChange={(e) => setOutputLanguage(e.target.value)}
                    className="w-full p-2 bg-gray-800 border border-gray-700 rounded-lg"
                  >
                    {OUTPUT_LANGUAGES.map(lang => (
                      <option key={lang.id} value={lang.id}>{lang.name}</option>
                    ))}
                  </select>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="flex justify-between">
        <button
          onClick={handleBackClick}
          className="border border-gray-700 hover:border-primary bg-transparent text-white py-2 px-6 rounded-lg flex items-center gap-2"
        >
          <ArrowLeft size={16} />
          <span>Geri</span>
        </button>
        <button
          onClick={handleGenerateClick}
          disabled={!hasContent() || processing}
          className={`primary-btn flex items-center gap-2 ${
            !hasContent() || processing ? 'opacity-50 cursor-not-allowed' : ''
          }`}
        >
          {processing ? (
            <>
              <span>İşleniyor...</span>
              <div className="h-4 w-4 rounded-full border-2 border-white border-t-transparent animate-spin"></div>
            </>
          ) : (
            <>
              <span>İçeriği İşle</span>
              <ArrowRight size={16} />
            </>
          )}
        </button>
      </div>
    </div>
  )
} 