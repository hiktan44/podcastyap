'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { 
  ArrowLeft, 
  Download, 
  Share2, 
  FileText, 
  CheckCircle, 
  Home,
  Loader,
  Video
} from 'lucide-react'
import { usePodcastContext } from '@/context/PodcastContext'
import { isGeminiTtsEnabled } from '@/services/gemini-tts'
import SaveEpisodeCard from '@/components/features/SaveEpisodeCard'

export default function ResultPage() {
  const router = useRouter()
  const { state, resetState } = usePodcastContext()
  const [processing, setProcessing] = useState(false)
  const [progress, setProgress] = useState(0)
  const [statusMessage, setStatusMessage] = useState<string>('')
  const audioUrl = state.podcastAudioUrl
  const [error, setError] = useState<string | null>(null)
  const [shareNote, setShareNote] = useState<string | null>(null)

  useEffect(() => {
    if (!audioUrl || !state.podcastText) router.replace('/create-podcast/script')
  }, [audioUrl, state.podcastText, router])

  const handleBackClick = () => {
    router.push('/create-podcast/script')
  }

  const handleViewScript = () => {
    const scriptText = state.podcastText || ''
    const scriptBlob = new Blob([scriptText], { type: 'text/plain' })
    const scriptUrl = URL.createObjectURL(scriptBlob)
    window.open(scriptUrl, '_blank')
  }

  // Ses kaydını cihazın paylaşım menüsüyle (WhatsApp, e-posta…) gönderir; desteklenmiyorsa indirir.
  // (Önceki "Embed Kodu" düğmesi var olmayan bir sayfaya ve geçici blob adresine işaret ediyordu;
  // "Paylaş" düğmesi ise hiçbir şey yapmıyordu.)
  const handleShare = async () => {
    if (!audioUrl) return
    setError(null)
    try {
      const blob = await fetch(audioUrl).then((r) => r.blob())
      const extension = blob.type.includes('wav') ? 'wav' : 'mp3'
      const file = new File([blob], `podcast.${extension}`, { type: blob.type || 'audio/wav' })
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title: 'Podcast' })
        return
      }
      handleDownload()
      setShareNote('Bu tarayıcı dosya paylaşımını desteklemiyor; kayıt indirildi, dosyayı dilediğin yerden gönderebilirsin.')
    } catch (shareError) {
      // Kullanıcı paylaşım penceresini kapattıysa hata sayılmaz.
      if ((shareError as Error)?.name !== 'AbortError') {
        console.error('Paylaşım hatası:', shareError)
        setError('Paylaşılamadı. Kaydı indirip dosyayı gönderebilirsin.')
      }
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
  if (!audioUrl || !state.podcastText) {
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
        
        <div className="mb-8 space-y-4">
          <audio src={audioUrl} controls className="w-full" />
          {error && <p role="alert" className="text-sm text-red-300">{error}</p>}
          <div className="flex flex-col items-start justify-between gap-4 rounded-lg border border-primary/40 bg-dark p-4 sm:flex-row sm:items-center">
            <div>
              <h3 className="font-semibold">Bu bölümü videoya dönüştür</h3>
              <p className="text-sm text-gray-300">İki sunucunun avatarını ve pozunu seçerek videoyu hazırla.</p>
            </div>
            <Link href="/video-podcast" className="primary-btn shrink-0 gap-2">
              <Video size={17} aria-hidden="true" />
              Avatarları seç
            </Link>
          </div>
          <SaveEpisodeCard
            key={audioUrl}
            script={state.podcastAudioText || state.podcastText}
            audioUrl={audioUrl}
            runs={state.podcastAudioRuns}
          />
        </div>

        {/* İndirme Seçenekleri */}
        <div className="p-4 bg-dark rounded-lg mb-8">
          <h3 className="text-lg font-medium mb-4">İndirme Seçenekleri</h3>
          
          <button onClick={handleDownload} className="primary-btn mb-5 gap-2">
            <Download size={16} aria-hidden="true" />
            Ses kaydını indir
          </button>

          <div className="flex flex-wrap gap-3">
            <button
              onClick={handleViewScript}
              className="flex items-center gap-2 px-4 py-2 bg-gray-800 hover:bg-gray-700 text-white rounded-lg border border-gray-700 transition-colors"
            >
              <FileText size={16} />
              <span>Scripti Görüntüle</span>
            </button>
            
            <button
              onClick={handleShare}
              className="flex items-center gap-2 px-4 py-2 bg-gray-800 hover:bg-gray-700 text-white rounded-lg border border-gray-700 transition-colors"
            >
              <Share2 size={16} />
              <span>Paylaş</span>
            </button>
          </div>
          {shareNote && <p className="mt-3 text-sm text-gray-300" role="status">{shareNote}</p>}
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