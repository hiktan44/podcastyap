'use client'

import { useState, useEffect, useRef } from 'react'
import { useRouter } from 'next/navigation'
import { Volume2, ArrowRight, ArrowLeft, Pause, Play, Search } from 'lucide-react'
import { usePodcastContext } from '@/context/PodcastContext'
import { getVoices, getVoicePreview } from '@/services/api'
import { isGeminiTtsEnabled } from '@/services/gemini-tts'
import { DEFAULT_GEMINI_FEMALE_VOICE, DEFAULT_GEMINI_MALE_VOICE } from '@/lib/gemini-voices'

interface Voice {
  id: string;
  name: string;
  gender: string;
  preview: string | null;
  description: string;
}

export default function PodcastVoicesPage() {
  const router = useRouter()
  const { state, setVoices } = usePodcastContext()
  const [allVoices, setAllVoices] = useState<Voice[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [searchValue, setSearchValue] = useState('')
  const [selectedMaleVoice, setSelectedMaleVoice] = useState(state.voices.maleVoiceId)
  const [selectedFemaleVoice, setSelectedFemaleVoice] = useState(state.voices.femaleVoiceId)
  const [previewingVoice, setPreviewingVoice] = useState<string | null>(null)
  const [previewError, setPreviewError] = useState<string | null>(null)
  const previewAudioRef = useRef<HTMLAudioElement | null>(null)

  useEffect(() => {
    // API'den sesleri yükle
    const loadVoices = async () => {
      try {
        setLoading(true)
        const voicesData = await getVoices()
        setAllVoices(voicesData)
      } catch (error) {
        setError(error instanceof Error ? error.message : 'Sesler yüklenirken bir hata oluştu')
        console.error('Sesler yüklenemedi:', error)
      } finally {
        setLoading(false)
      }
    }

    loadVoices()
  }, [])

  // Context'teki değerleri lokal state'e yükle. Seçim yoksa önerilen sesler seçili gelir; böylece
  // "İleri" düğmesi kilitli kalmaz (önceden 30 sesin altındaki düğme açıklamasız pasif duruyordu).
  useEffect(() => {
    const gemini = isGeminiTtsEnabled()
    setSelectedMaleVoice(state.voices.maleVoiceId || (gemini ? DEFAULT_GEMINI_MALE_VOICE : ''))
    setSelectedFemaleVoice(state.voices.femaleVoiceId || (gemini ? DEFAULT_GEMINI_FEMALE_VOICE : ''))
  }, [state.voices])

  const maleVoices = allVoices.filter(voice => voice.gender === 'Erkek')
  const femaleVoices = allVoices.filter(voice => voice.gender === 'Kadın')

  const filteredMaleVoices = searchValue
    ? maleVoices.filter(voice => 
        voice.name.toLowerCase().includes(searchValue.toLowerCase()) ||
        voice.description.toLowerCase().includes(searchValue.toLowerCase())
      )
    : maleVoices

  const filteredFemaleVoices = searchValue
    ? femaleVoices.filter(voice => 
        voice.name.toLowerCase().includes(searchValue.toLowerCase()) ||
        voice.description.toLowerCase().includes(searchValue.toLowerCase())
      )
    : femaleVoices

  const canProceed = selectedMaleVoice && selectedFemaleVoice

  const handleNextClick = () => {
    // Sesler seçilmediyse uyarı göster
    if (!selectedMaleVoice || !selectedFemaleVoice) {
      alert('Lütfen hem erkek hem kadın sunucu sesi seçiniz!');
      return;
    }
    
    // State'i güncelle ve sonraki adıma geç
    setVoices({
      maleVoiceId: selectedMaleVoice,
      femaleVoiceId: selectedFemaleVoice
    })
    console.log(`Sesler seçildi - Erkek: ${selectedMaleVoice}, Kadın: ${selectedFemaleVoice}`);
    router.push('/create-podcast/settings')
  }

  const handleBackClick = () => {
    router.push('/create-podcast/hosts')
  }

  const previewVoice = async (voiceId: string) => {
    try {
      if (previewingVoice === voiceId && previewAudioRef.current) {
        previewAudioRef.current.pause()
        previewAudioRef.current.currentTime = 0
        previewAudioRef.current = null
        setPreviewingVoice(null)
        return
      }

      if (previewAudioRef.current) {
        previewAudioRef.current.pause()
        previewAudioRef.current.currentTime = 0
        previewAudioRef.current = null
      }

      setPreviewingVoice(voiceId)
      setPreviewError(null)

      // API'den ses örneğini al
      const audioUrl = await getVoicePreview(voiceId)
      
      const audio = new Audio(audioUrl)

      const cleanupAudio = () => {
        if (previewAudioRef.current === audio) {
          previewAudioRef.current = null
          setPreviewingVoice(null)
        }
      }

      audio.addEventListener('error', () => {
        console.error('Ses oynatma hatası')
        cleanupAudio()
        setPreviewError('Ses örneği oynatılamadı.')
      })

      audio.addEventListener('ended', cleanupAudio)

      try {
        previewAudioRef.current = audio
        await audio.play()
      } catch (playError) {
        console.error('Oynatma hatası:', playError)
        cleanupAudio()
        throw playError
      }
    } catch (error) {
      console.error('Ses önizleme hatası:', error)
      setPreviewingVoice(null)
      setPreviewError(`Ses örneği alınamadı: ${error instanceof Error && error.message ? error.message : 'bilinmeyen hata'}`)
    }
  }

  const renderVoiceCard = (voice: Voice, isSelected: boolean, setSelected: (id: string) => void) => (
    <div 
      key={voice.id}
      className={`p-4 rounded-lg cursor-pointer transition-colors ${
        isSelected ? 'bg-primary/20 border-2 border-primary' : 'bg-secondary hover:bg-opacity-80'
      }`}
      onClick={() => setSelected(voice.id)}
    >
      <div className="flex justify-between items-center mb-2">
        <h3 className="font-medium">{voice.name}</h3>
        <button 
          onClick={(e) => {
            e.stopPropagation()
            previewVoice(voice.id)
          }}
          className="p-2 text-primary hover:bg-gray-700/50 rounded-full"
        >
          {previewingVoice === voice.id ? <Pause size={16} /> : <Play size={16} />}
        </button>
      </div>
      <p className="text-sm text-gray-300">{voice.description}</p>
    </div>
  )

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-primary"></div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="bg-red-500/10 border border-red-500 rounded-lg p-6 text-center">
        <h3 className="text-xl font-bold text-red-500 mb-2">Hata</h3>
        <p className="text-gray-200">{error}</p>
        <button 
          onClick={() => {
            if (typeof window !== 'undefined') {
              window.location.reload();
            }
          }}
          className="mt-4 primary-btn"
        >
          Yeniden Dene
        </button>
      </div>
    )
  }

  return (
    <div className="max-w-4xl mx-auto">
      <div className="flex items-center justify-between mb-8">
        <h1 className="text-3xl font-bold">Podcast Sesleri</h1>
        <div className="flex items-center text-gray-400">
          <Volume2 className="mr-2" size={18} />
          <span>Adım 3/5</span>
        </div>
      </div>

      <p className="mb-4 text-sm text-gray-300">
        Önerilen sesler seçili geldi. İstersen karta tıklayarak değiştir, ▶ ile örneğini dinle; sesleri senaryo adımında da değiştirebilirsin.
      </p>

      <div className="mb-6">
        <div className="relative">
          <input
            type="text"
            placeholder="Ses ara (isim, açıklama...)"
            value={searchValue}
            onChange={(e) => setSearchValue(e.target.value)}
            className="w-full px-4 py-2 pl-10 text-gray-300 bg-secondary border border-gray-700 rounded-lg focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary"
          />
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-gray-500" />
        </div>
      </div>

      {previewError && (
        <p role="alert" className="mb-6 rounded-lg border border-red-500 bg-red-500/15 p-3 text-sm text-red-200">{previewError}</p>
      )}

      <div className="space-y-8">
        <div className="bg-secondary/50 rounded-lg p-6">
          <h2 className="text-xl font-medium mb-6 text-purple-400">Erkek Sunucu Sesi</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filteredMaleVoices.length > 0 ? (
              filteredMaleVoices.map(voice => 
                renderVoiceCard(voice, selectedMaleVoice === voice.id, setSelectedMaleVoice)
              )
            ) : (
              <div className="col-span-2 py-6 text-center text-gray-400">
                Arama kriterlerine uygun erkek sesi bulunamadı
              </div>
            )}
          </div>
        </div>

        <div className="bg-secondary/50 rounded-lg p-6">
          <h2 className="text-xl font-medium mb-6 text-pink-400">Kadın Sunucu Sesi</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filteredFemaleVoices.length > 0 ? (
              filteredFemaleVoices.map(voice => 
                renderVoiceCard(voice, selectedFemaleVoice === voice.id, setSelectedFemaleVoice)
              )
            ) : (
              <div className="col-span-2 py-6 text-center text-gray-400">
                Arama kriterlerine uygun kadın sesi bulunamadı
              </div>
            )}
          </div>
        </div>
      </div>

      {!canProceed && (
        <p className="mt-6 text-sm text-amber-300" role="status">
          Devam etmek için bir erkek ve bir kadın sunucu sesi seç.
        </p>
      )}

      <div className="flex justify-between mt-8">
        <button
          onClick={handleBackClick}
          className="border border-gray-700 hover:border-primary bg-transparent text-white py-2 px-6 rounded-lg flex items-center gap-2"
        >
          <ArrowLeft size={16} />
          <span>Geri</span>
        </button>
        <button
          onClick={handleNextClick}
          disabled={!canProceed}
          className={`flex items-center gap-2 py-2 px-6 rounded-lg ${
            canProceed 
              ? 'primary-btn' 
              : 'bg-gray-800 border border-gray-700 cursor-not-allowed text-gray-400'
          }`}
        >
          <span>İleri</span>
          <ArrowRight size={16} />
        </button>
      </div>
    </div>
  )
} 