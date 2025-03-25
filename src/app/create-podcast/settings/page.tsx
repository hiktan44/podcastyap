'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { Settings, ArrowRight, ArrowLeft, Clock, Volume2, Mic2 } from 'lucide-react'
import { usePodcastContext } from '@/context/PodcastContext'

export default function PodcastSettingsPage() {
  const router = useRouter()
  const { state, setVoiceSettings } = usePodcastContext()
  
  const [speed, setSpeed] = useState(state.voiceSettings.speed)
  const [pitch, setPitch] = useState(state.voiceSettings.pitch)
  const [emphasis, setEmphasis] = useState(state.voiceSettings.emphasis)

  useEffect(() => {
    // Context'teki değerleri lokal state'e yükle
    setSpeed(state.voiceSettings.speed)
    setPitch(state.voiceSettings.pitch)
    setEmphasis(state.voiceSettings.emphasis)
  }, [state.voiceSettings])

  const handleNextClick = () => {
    // State'i güncelle ve sonraki adıma geç
    setVoiceSettings({
      speed,
      pitch,
      emphasis
    })
    router.push('/create-podcast/content')
  }

  const handleBackClick = () => {
    router.push('/create-podcast/voices')
  }

  const formatSpeed = (value: number) => {
    return `${value.toFixed(1)}x`
  }

  const formatPitch = (value: number) => {
    if (value === 0) return 'Normal'
    return value > 0 ? `+${value}` : value.toString()
  }

  const formatEmphasis = (value: number) => {
    if (value === 1) return 'Normal'
    return value < 1 ? 'Yumuşak' : 'Vurgulu'
  }

  return (
    <div className="max-w-2xl mx-auto">
      <div className="flex items-center justify-between mb-8">
        <h1 className="text-3xl font-bold">Ses Ayarları</h1>
        <div className="flex items-center text-gray-400">
          <Settings className="mr-2" size={18} />
          <span>Adım 4/5</span>
        </div>
      </div>

      <div className="bg-secondary rounded-lg p-6 mb-8">
        <h2 className="text-xl font-medium mb-2">Konuşma hızı, ton ve vurgu ayarlarını yapın</h2>
        <p className="text-gray-300 mb-6">
          Bu ayarlar, ses sentezi sırasında kullanılacak parametreleri belirler.
          Konuşma hızı, ton yüksekliği ve vurgu seviyesi gibi özellikleri düzenleyebilirsiniz.
        </p>

        <div className="space-y-8">
          {/* Konuşma Hızı */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-lg font-medium flex items-center">
                <Clock size={20} className="mr-2 text-primary" />
                Konuşma Hızı
              </label>
              <span className="text-sm bg-gray-800 px-2 py-1 rounded">{formatSpeed(speed)}</span>
            </div>
            <p className="text-sm text-gray-400 mb-4">
              Konuşmanın ne kadar hızlı veya yavaş olacağını belirler.
            </p>
            <div className="flex items-center gap-4">
              <span className="text-xs text-gray-400">0.5x</span>
              <input
                type="range"
                min={0.5}
                max={2.0}
                step={0.1}
                value={speed}
                onChange={(e) => setSpeed(parseFloat(e.target.value))}
                className="flex-1 accent-primary"
              />
              <span className="text-xs text-gray-400">2.0x</span>
            </div>
          </div>

          {/* Ses Tonu */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-lg font-medium flex items-center">
                <Volume2 size={20} className="mr-2 text-primary" />
                Ses Tonu
              </label>
              <span className="text-sm bg-gray-800 px-2 py-1 rounded">{formatPitch(pitch)}</span>
            </div>
            <p className="text-sm text-gray-400 mb-4">
              Sesin ne kadar yüksek veya alçak tonda olacağını belirler.
            </p>
            <div className="flex items-center gap-4">
              <span className="text-xs text-gray-400">-10</span>
              <input
                type="range"
                min={-10}
                max={10}
                step={1}
                value={pitch}
                onChange={(e) => setPitch(parseInt(e.target.value))}
                className="flex-1 accent-primary"
              />
              <span className="text-xs text-gray-400">+10</span>
            </div>
          </div>

          {/* Vurgu Seviyesi */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-lg font-medium flex items-center">
                <Mic2 size={20} className="mr-2 text-primary" />
                Vurgu Seviyesi
              </label>
              <span className="text-sm bg-gray-800 px-2 py-1 rounded">{formatEmphasis(emphasis)}</span>
            </div>
            <p className="text-sm text-gray-400 mb-4">
              Konuşmadaki vurgu ve tonlama seviyesini belirler.
            </p>
            <div className="flex items-center gap-4">
              <span className="text-xs text-gray-400">0.5</span>
              <input
                type="range"
                min={0.5}
                max={1.0}
                step={0.1}
                value={emphasis}
                onChange={(e) => setEmphasis(parseFloat(e.target.value))}
                className="flex-1 accent-primary"
              />
              <span className="text-xs text-gray-400">1.0</span>
            </div>
            <p className="text-xs text-gray-500 mt-1">
              Not: ElevenLabs API vurgu değeri için 0.5 - 1.0 arasında değer kabul eder.
            </p>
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
          onClick={handleNextClick}
          className="primary-btn flex items-center gap-2"
        >
          <span>İleri</span>
          <ArrowRight size={16} />
        </button>
      </div>
    </div>
  )
} 