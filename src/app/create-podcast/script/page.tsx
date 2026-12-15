'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { FileText, ArrowRight, ArrowLeft, Save, Mic, FileCheck, Volume2, Loader } from 'lucide-react'
import { usePodcastContext } from '@/context/PodcastContext'
import { generatePodcastAudio } from '@/services/elevenlabs'
import { generateGeminiPodcastRecording, isGeminiTtsEnabled } from '@/services/gemini-tts'
import GeminiVoicePicker from '@/components/features/GeminiVoicePicker'
import { loginHref } from '@/services/auth-client'

export default function ScriptPage() {
  const router = useRouter()
  const { state, setPodcastText, setPodcastAudioUrl } = usePodcastContext()
  const [script, setScript] = useState(state.podcastText || '')
  const [processing, setProcessing] = useState(false)
  const [progress, setProgress] = useState(0)
  const [statusMessage, setStatusMessage] = useState<string>('')
  const [error, setError] = useState<string | null>(null)
  const [loginNeeded, setLoginNeeded] = useState(false)

  useEffect(() => {
    if (!state.podcastText) {
      router.replace('/create-podcast/content')
      return
    }
    setScript(state.podcastText)
  }, [state.podcastText, router])

  const handleBackClick = () => {
    router.push('/create-podcast/content')
  }

  const handleScriptChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setScript(e.target.value)
  }

  const handleScriptSave = () => {
    setPodcastText(script)
  }

  const handleCreateVideo = () => {
    setPodcastText(script)
    router.push('/video-podcast')
  }

  const handleGeneratePodcast = async () => {
    if (!script) return

    // Ses seçilip seçilmediğini kontrol et
    if (!state.voices.maleVoiceId || !state.voices.femaleVoiceId) {
      setError('Lütfen önce erkek ve kadın sunucu seslerini seçin!');
      setTimeout(() => {
        router.push('/create-podcast/voices');
      }, 3000);
      return;
    }

    try {
      setProcessing(true)
      setProgress(10)
      setStatusMessage('Podcast oluşturma hazırlanıyor...')
      setError(null)
      
      // Context'e script'i kaydet
      setPodcastText(script)
      
      setProgress(30)
      setStatusMessage('Ses dosyaları hazırlanıyor...')
      
      const { maleVoiceId, femaleVoiceId } = state.voices
      const recording = isGeminiTtsEnabled()
        ? await generateGeminiPodcastRecording(script, maleVoiceId, femaleVoiceId, (finished, total) => {
            if (total) setProgress(30 + Math.round(50 * finished / total))
          })
        : { url: await generatePodcastAudio(script, maleVoiceId, femaleVoiceId, state.voiceSettings), runs: [] }
      if (!recording.url || recording.url === '/default-audio.mp3' || recording.url === '/demo-audio.mp3') {
        throw new Error('Seslendirme tamamlanamadı.')
      }
      setPodcastAudioUrl(recording.url, recording.runs)

      setProgress(90)
      setStatusMessage('Podcast hazırlandı, yönlendiriliyor...')
      
      // Sonuç sayfasına yönlendir
      router.push('/create-podcast/result')
    } catch (error) {
      console.error('Podcast oluşturma hatası:', error)
      setLoginNeeded((error as { loginRequired?: boolean } | null)?.loginRequired === true)
      setError(`Podcast seslendirilemedi: ${error instanceof Error && error.message ? error.message : 'Bilinmeyen hata'} Senaryon duruyor; tekrar deneyebilirsin.`)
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
          <h3 className="text-xl font-medium text-center mb-4">Podcast Oluşturuluyor</h3>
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
      <div className="mb-5 flex justify-end">
        <button type="button" onClick={handleCreateVideo} disabled={!script.trim() || processing}
          className="rounded-md border border-border px-4 py-2 font-medium text-foreground hover:border-primary disabled:opacity-50">
          Bu senaryodan video yap
        </button>
      </div>

      <div className="flex items-center justify-between mb-8">
        <h1 className="text-3xl font-bold">Podcast Metni</h1>
        <div className="flex items-center text-gray-400">
          <FileText className="mr-2" size={18} />
          <span>Adım 5/6</span>
        </div>
      </div>

      {error && (
        <div className="mb-6 p-4 bg-red-500/20 border border-red-500 rounded-lg">
          <p className="text-red-400">{error}</p>
          {loginNeeded && (
            <p className="mt-2 text-sm text-gray-300">
              Oturumun sona ermiş. Senaryonu kaybetmemek için kopyala, sonra{' '}
              <a href={loginHref('/create-podcast')} className="text-primary underline">yeniden giriş yap</a>.
            </p>
          )}
        </div>
      )}

      <div className="bg-secondary rounded-lg p-6 mb-8">
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-xl font-medium">Podcast scriptini düzenleyin</h2>
          <button
            onClick={handleScriptSave}
            className="flex items-center gap-1 px-3 py-1 text-sm bg-gray-700 hover:bg-gray-600 text-white rounded-md transition-colors"
          >
            <Save size={14} />
            <span>Kaydet</span>
          </button>
        </div>
        
        <p className="text-gray-300 mb-6">
          Yapay zeka tarafından oluşturulan podcast metnini düzenleyebilirsiniz. 
          Her konuşmacının cümlesi yeni bir satırda başlamalıdır (Erkek: / Kadın: formatında).
        </p>

        <div className="p-4 bg-gray-800 rounded-lg mb-6">
          <div className="flex items-center gap-2 mb-3">
            <FileCheck className="text-green-400" size={16} />
            <span className="text-sm text-green-400">Format Açıklaması</span>
          </div>

          <div className="text-sm text-gray-300 space-y-2">
            <p>Podcast metni aşağıdaki formatta olmalıdır:</p>
            <p><span className="text-purple-400">Erkek:</span> [Erkek sunucunun konuşması]</p>
            <p><span className="text-pink-400">Kadın:</span> [Kadın sunucunun konuşması]</p>
            <p>Ses ve duygu ifadeleri köşeli parantez içinde belirtilebilir: [gülümseyerek]</p>
          </div>
        </div>
        
        <textarea
          value={script}
          onChange={handleScriptChange}
          className="w-full h-96 px-4 py-3 rounded-lg bg-dark border border-gray-700 focus:outline-none focus:border-primary resize-none font-mono text-sm"
          placeholder="Erkek: Podcast scriptini buraya yazın.
Kadın: Her konuşmacı için yeni satır kullanın."
        />

        {isGeminiTtsEnabled() ? <GeminiVoicePicker /> : (
        <div className="mt-4 text-sm text-gray-400">
          <div className="flex items-center gap-1">
            <Volume2 size={14} />
            <span>Seçilen Erkek Sesi:</span>
            <span className="text-purple-400">{state.voices.maleVoiceId || 'Ses seçilmedi'}</span>
          </div>
          <div className="flex items-center gap-1">
            <Volume2 size={14} />
            <span>Seçilen Kadın Sesi:</span>
            <span className="text-pink-400">{state.voices.femaleVoiceId || 'Ses seçilmedi'}</span>
          </div>
        </div>
        )}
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
          onClick={handleGeneratePodcast}
          disabled={!script || processing}
          className={`primary-btn flex items-center gap-2 ${
            !script || processing ? 'opacity-50 cursor-not-allowed' : ''
          }`}
        >
          {processing ? (
            <>
              <span>Podcast Oluşturuluyor...</span>
              <div className="h-4 w-4 rounded-full border-2 border-white border-t-transparent animate-spin"></div>
            </>
          ) : (
            <>
              <span>Podcast Oluştur</span>
              <Mic size={16} />
            </>
          )}
        </button>
      </div>
    </div>
  )
} 