'use client'

import { useState, useEffect, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { 
  ArrowLeft, 
  Download, 
  Share2, 
  FileText, 
  CheckCircle, 
  ExternalLink,
  Home,
  Loader
} from 'lucide-react'
import { usePodcastContext } from '@/context/PodcastContext'
import * as elevenlabsService from '@/services/elevenlabs'
import { isGeminiTtsEnabled } from '@/services/gemini-tts'

export default function ResultPage() {
  const router = useRouter()
  const { state, resetState } = usePodcastContext()
  const [downloadFormat, setDownloadFormat] = useState<'mp3' | 'wav'>('mp3')
  const [processing, setProcessing] = useState(false)
  const [progress, setProgress] = useState(0)
  const [statusMessage, setStatusMessage] = useState<string>('')
  const [audioUrl, setAudioUrl] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  // Ses oluşturma fonksiyonu
  const generateAudio = useCallback(async () => {
    if (!state.podcastText) return;
    
    try {
      setLoading(true)
      setError(null)
      
      console.log('Podcast seslendirme başlatılıyor...')
      console.log('Script uzunluğu:', state.podcastText?.length)
      console.log('Erkek ses ID:', state.voices.maleVoiceId)
      console.log('Kadın ses ID:', state.voices.femaleVoiceId)
      
      // API ile ses oluştur - doğrudan elevenlabs servisini kullan
      const generatedAudioUrl = await elevenlabsService.generatePodcastAudio(
        state.podcastText || '',
        state.voices.maleVoiceId,
        state.voices.femaleVoiceId,
        state.voiceSettings
      )
      
      if (!generatedAudioUrl || generatedAudioUrl === '/default-audio.mp3') {
        throw new Error('Ses dosyası oluşturulamadı')
      }
      
      console.log('Ses URL alındı:', generatedAudioUrl.substring(0, 30) + '...')
      setAudioUrl(generatedAudioUrl)
    } catch (error) {
      console.error('Ses oluşturma hatası:', error)
      setError(error instanceof Error ? error.message : 'Ses dosyası oluşturulamadı')
      
      // Mock ses URL'si kullan
      setAudioUrl('/default-audio.mp3')
    } finally {
      setLoading(false)
    }
  }, [state.podcastText, state.voices, state.voiceSettings]);

  useEffect(() => {
    // Audio URL yoksa script sayfasına yönlendir
    if (!state.podcastAudioUrl) {
      router.push('/create-podcast/script')
    }
  }, [state.podcastAudioUrl, router])

  useEffect(() => {
    // Podcast metni yoksa geri yönlendir
    if (!state.podcastText) {
      router.push('/create-podcast/script')
      return
    }
    
    generateAudio();
  }, [state.podcastText, router, generateAudio])

  const handleBackClick = () => {
    router.push('/create-podcast/script')
  }

  const handleViewScript = () => {
    const scriptText = state.podcastText || ''
    const scriptBlob = new Blob([scriptText], { type: 'text/plain' })
    const scriptUrl = URL.createObjectURL(scriptBlob)
    window.open(scriptUrl, '_blank')
  }

  const handleEmbed = () => {
    if (!state.podcastAudioUrl) return

    setProcessing(true)
    setProgress(10)
    setStatusMessage('Embed kodu hazırlanıyor...')

    try {
      setTimeout(() => {
        setProgress(50)
        setStatusMessage('Embed kodu oluşturuluyor...')

        // Podcast sabit URL'ı oluştur (gerçek uygulamada burada bir API çağrısı olabilir)
        const podcastUrl = state.podcastAudioUrl || '';
        
        // Embed kodu
        const embedCode = `<iframe src="${window.location.origin}/embed-player?url=${encodeURIComponent(podcastUrl)}" width="100%" height="180" frameBorder="0" allow="autoplay"></iframe>`;
        
        // Kodu panoya kopyala
        navigator.clipboard.writeText(embedCode)
          .then(() => {
            setProgress(100);
            setStatusMessage('Embed kodu panoya kopyalandı!');
            alert('Embed kodu panoya kopyalandı!');
            
            setTimeout(() => {
              setProcessing(false);
              setProgress(0);
              setStatusMessage('');
            }, 1000);
          })
          .catch((err) => {
            console.error('Panoya kopyalama hatası:', err);
            setStatusMessage('Embed kodu oluşturuldu, fakat kopyalanamadı.');
            alert(`Embed kodu: ${embedCode}`);
            
            setTimeout(() => {
              setProcessing(false);
              setProgress(0);
              setStatusMessage('');
            }, 1000);
          });
      }, 1000);
    } catch (error) {
      console.error('Embed oluşturma hatası:', error);
      setStatusMessage('Embed kodu oluşturulurken bir hata oluştu!');
      setTimeout(() => {
        setProcessing(false);
        setProgress(0);
        setStatusMessage('');
      }, 3000);
    }
  }

  const handleDownload = () => {
    if (audioUrl) {
      // Blob URL'sinden dosyayı indir
      try {
        const link = document.createElement('a')
        link.href = audioUrl
        // Gemini seslendirmesi WAV üretir; diğer servisler MP3.
        link.download = isGeminiTtsEnabled() ? 'podcast.wav' : 'podcast.mp3'
        link.click()
      } catch (error) {
        console.error('Dosya indirme hatası:', error)
        setError('Dosya indirilemedi. Lütfen manuel olarak kaydedin.')
      }
    }
  }

  const handleCreateNew = () => {
    resetState()
    router.push('/create-podcast')
  }

  const handleGoHome = () => {
    resetState()
    router.push('/')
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
          <h3 className="text-xl font-medium text-center mb-4">İşleniyor</h3>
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

  // Görüntülenecek ses dosyası yoksa
  if (!state.podcastAudioUrl && !audioUrl) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh]">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-primary mb-4"></div>
        <p className="text-gray-400">Yükleniyor...</p>
      </div>
    )
  }

  return (
    <div className="max-w-4xl mx-auto">
      {/* İlerleme çubuğu */}
      <ProgressBar />

      <div className="flex items-center justify-between mb-8">
        <h1 className="text-3xl font-bold">Podcast Hazır</h1>
        <div className="flex items-center text-gray-400">
          <CheckCircle className="mr-2" size={18} />
          <span>Adım 6/6</span>
        </div>
      </div>

      <div className="bg-secondary rounded-lg p-6 mb-8">
        <h2 className="text-xl font-medium mb-6">Podcast&apos;inizi dinleyin ve indirin</h2>
        
        {/* Audio Player */}
        <div className="mb-8">
          {loading ? (
            <div className="flex flex-col items-center justify-center py-12">
              <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-primary mb-4"></div>
              <p className="text-gray-300">Podcast seslendirilmesi oluşturuluyor...</p>
              <p className="text-gray-400 text-sm mt-2">Bu işlem 30-60 saniye sürebilir</p>
            </div>
          ) : error ? (
            <div className="bg-red-500/10 border border-red-500 rounded-lg p-6 text-center">
              <h3 className="text-xl font-bold text-red-500 mb-2">Hata</h3>
              <p className="text-gray-300">{error}</p>
              <button 
                onClick={generateAudio}
                className="mt-4 primary-btn"
              >
                Yeniden Dene
              </button>
            </div>
          ) : (
            <div>
              <audio 
                src={audioUrl || state.podcastAudioUrl || ''} 
                controls 
                className="w-full" 
              />
              
              <div className="mt-6 flex flex-wrap justify-center gap-3">
                <button
                  onClick={handleDownload}
                  className="primary-btn flex items-center gap-2"
                  disabled={!audioUrl}
                >
                  <Download size={16} />
                  <span>Podcast İndir</span>
                </button>
                <Link href="/video-podcast" className="rounded-md border border-border px-4 py-2 font-medium hover:border-primary">
                  Bu senaryodan video yap
                </Link>
              </div>
            </div>
          )}
        </div>
        
        {/* İndirme Seçenekleri */}
        <div className="p-4 bg-dark rounded-lg mb-8">
          <h3 className="text-lg font-medium mb-4">İndirme Seçenekleri</h3>
          
          <div className="flex flex-col sm:flex-row sm:items-center gap-4 mb-6">
            <div className="flex items-center gap-3">
              <label className="text-sm text-gray-300">Format:</label>
              <select 
                value={downloadFormat}
                onChange={(e) => setDownloadFormat(e.target.value as 'mp3' | 'wav')}
                className="px-3 py-2 rounded-lg bg-gray-800 border border-gray-700 focus:outline-none focus:border-primary"
              >
                <option value="mp3">MP3</option>
                <option value="wav">WAV</option>
              </select>
            </div>
            
            <button
              onClick={handleDownload}
              className="primary-btn flex items-center gap-2"
            >
              <Download size={16} />
              <span>Podcast&apos;i İndir</span>
            </button>
          </div>
          
          <div className="flex flex-wrap gap-3">
            <button
              onClick={handleViewScript}
              className="flex items-center gap-2 px-4 py-2 bg-gray-800 hover:bg-gray-700 text-white rounded-lg border border-gray-700 transition-colors"
            >
              <FileText size={16} />
              <span>Scripti Görüntüle</span>
            </button>
            
            <button
              onClick={handleEmbed}
              className="flex items-center gap-2 px-4 py-2 bg-gray-800 hover:bg-gray-700 text-white rounded-lg border border-gray-700 transition-colors"
            >
              <ExternalLink size={16} />
              <span>Embed Kodu</span>
            </button>
            
            <button
              className="flex items-center gap-2 px-4 py-2 bg-gray-800 hover:bg-gray-700 text-white rounded-lg border border-gray-700 transition-colors"
            >
              <Share2 size={16} />
              <span>Paylaş</span>
            </button>
          </div>
        </div>
        
        {/* Podcast Bilgileri */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
          <div className="bg-dark p-4 rounded-lg">
            <h4 className="text-gray-400 mb-2">Süre</h4>
            <p>{state.duration} dakika</p>
          </div>
          <div className="bg-dark p-4 rounded-lg">
            <h4 className="text-gray-400 mb-2">Model</h4>
            <p>{state.aiModel}</p>
          </div>
          <div className="bg-dark p-4 rounded-lg">
            <h4 className="text-gray-400 mb-2">Erkek Sesi</h4>
            <p>{state.voices.maleVoiceId || 'Belirtilmedi'}</p>
          </div>
          <div className="bg-dark p-4 rounded-lg">
            <h4 className="text-gray-400 mb-2">Kadın Sesi</h4>
            <p>{state.voices.femaleVoiceId || 'Belirtilmedi'}</p>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap gap-4 justify-between">
        <button
          onClick={handleBackClick}
          className="border border-gray-700 hover:border-primary bg-transparent text-white py-2 px-6 rounded-lg flex items-center gap-2"
        >
          <ArrowLeft size={16} />
          <span>Metne Geri Dön</span>
        </button>
        
        <div className="flex gap-3">
          <button
            onClick={handleGoHome}
            className="border border-gray-700 hover:border-primary bg-transparent text-white py-2 px-6 rounded-lg flex items-center gap-2"
          >
            <Home size={16} />
            <span>Ana Sayfa</span>
          </button>
          
          <button
            onClick={handleCreateNew}
            className="primary-btn flex items-center gap-2"
          >
            <span>Yeni Podcast Oluştur</span>
          </button>
        </div>
      </div>
    </div>
  )
} 