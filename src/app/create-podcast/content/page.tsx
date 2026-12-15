'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { FileText, ArrowRight, ArrowLeft, Upload, Globe, FileEdit, Loader } from 'lucide-react'
import { usePodcastContext } from '@/context/PodcastContext'
import { FileUpload } from '@/components/FileUpload'
import { generatePodcastFromFiles, generatePodcastFromText, generatePodcastFromUrl } from '@/services/api'
import { loginHref } from '@/services/auth-client'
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
  const [error, setError] = useState<string | null>(null)
  const [loginNeeded, setLoginNeeded] = useState(false)
  const [scanNote, setScanNote] = useState<string | null>(null)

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
    setError(null)
    setScanNote(null)

    let normalizedUrl: string | null = null
    if (activeTab === 'url') {
      normalizedUrl = validateUrl(url)
      if (!normalizedUrl) return
      setUrl(normalizedUrl)
    }

    try {
      setProcessing(true)
      setProgress(15)
      setStatusMessage('İçerik hazırlanıyor...')

      setContentSource({
        type: activeTab,
        files: activeTab === 'file' ? fileList : null,
        url: activeTab === 'url' ? normalizedUrl ?? url : '',
        text: activeTab === 'text' ? text : '',
      })
      setAIModel(selectedModel)

      let podcastScript = ''
      if (activeTab === 'file' && fileList) {
        setProgress(30)
        setStatusMessage('Dosya okunuyor ve senaryo yazılıyor...')
        podcastScript = await generatePodcastFromFiles(fileList, state.duration, outputLanguage, selectedModel)
      } else if (activeTab === 'url' && normalizedUrl) {
        setProgress(30)
        setStatusMessage('Web sitesi taranıyor...')
        podcastScript = await generatePodcastFromUrl(normalizedUrl, state.duration, outputLanguage, selectedModel, (page) => {
          setProgress(55)
          setStatusMessage(
            `${page.pages > 1 ? `${page.pages} sayfa` : 'Sayfa'} okundu (${page.text.length.toLocaleString('tr-TR')} karakter). Senaryo yazılıyor...`,
          )
          setScanNote(`${page.pages > 1 ? `${page.pages} sayfa` : '1 sayfa'} okundu, ${page.text.length.toLocaleString('tr-TR')} karakter metin alındı.`)
        })
      } else {
        setProgress(30)
        setStatusMessage('Senaryo yazılıyor...')
        podcastScript = await generatePodcastFromText(text, state.duration, outputLanguage, selectedModel)
      }

      if (!podcastScript || podcastScript.trim().length === 0) {
        throw new Error('Podcast metni oluşturulamadı. Farklı bir içerik ya da model dene.')
      }

      setProgress(90)
      setStatusMessage('Senaryo hazır, yönlendiriliyor...')
      setPodcastText(podcastScript)
      router.push('/create-podcast/script')
    } catch (caught) {
      console.error('İçerik işleme hatası:', caught)
      const loginRequired = (caught as { loginRequired?: boolean } | null)?.loginRequired === true
      setLoginNeeded(loginRequired)
      setError(caught instanceof Error && caught.message ? caught.message : 'İçerik işlenemedi. Lütfen tekrar dene.')
    } finally {
      setProcessing(false)
      setProgress(0)
      setStatusMessage('')
    }
  }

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
                  Bir web sitesinin ya da sayfanın adresini girin (ör. postaist.com ya da postaist.com/blog). Sayfa ve gerekirse aynı sitedeki birkaç sayfa daha okunur, içerik podcast metnine dönüştürülür.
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

      {error && (
        <div role="alert" className="mb-6 rounded-lg border border-red-500 bg-red-500/15 p-4">
          <p className="font-medium text-red-300">İçerik işlenemedi</p>
          <p className="mt-1 text-sm text-red-200">{error}</p>
          {scanNote && <p className="mt-1 text-sm text-gray-300">Site taraması tamamlanmıştı: {scanNote}</p>}
          {loginNeeded ? (
            <a href={loginHref('/create-podcast/content')} className="primary-btn mt-3 inline-flex">Giriş yap</a>
          ) : (
            selectedModel !== 'none' && (
              <p className="mt-2 text-sm text-gray-300">
                Tekrar deneyebilir ya da model olarak &quot;Direkt Formatlama&quot;yı seçip yapay zekâ olmadan devam edebilirsin.
              </p>
            )
          )}
        </div>
      )}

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