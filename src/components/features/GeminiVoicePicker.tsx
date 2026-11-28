'use client'

// Senaryo sayfasında Murat (erkek) ve Elif (kadın) için Gemini sesi seçimi ve önizlemesi.
// Seçim PodcastContext'e yazılır; sonuç sayfası seslendirmede bu sesleri kullanır.

import { useEffect, useRef, useState } from 'react'
import { Loader, Pause, Play } from 'lucide-react'
import { usePodcastContext } from '@/context/PodcastContext'
import {
  DEFAULT_GEMINI_FEMALE_VOICE,
  DEFAULT_GEMINI_MALE_VOICE,
  GEMINI_VOICES,
  isGeminiVoice,
} from '@/lib/gemini-voices'
import { generateGeminiVoicePreview } from '@/services/gemini-tts'

type Role = 'male' | 'female'

const ROLES: Array<{ role: Role; label: string; gender: 'Erkek' | 'Kadın'; accent: string }> = [
  { role: 'male', label: 'Murat (erkek sunucu)', gender: 'Erkek', accent: 'text-purple-400' },
  { role: 'female', label: 'Elif (kadın sunucu)', gender: 'Kadın', accent: 'text-pink-400' },
]

export default function GeminiVoicePicker() {
  const { state, setVoices } = usePodcastContext()
  const maleVoice = isGeminiVoice(state.voices.maleVoiceId) ? state.voices.maleVoiceId : DEFAULT_GEMINI_MALE_VOICE
  const femaleVoice = isGeminiVoice(state.voices.femaleVoiceId) ? state.voices.femaleVoiceId : DEFAULT_GEMINI_FEMALE_VOICE

  const [previewing, setPreviewing] = useState<Role | null>(null)
  const [loading, setLoading] = useState<Role | null>(null)
  const [error, setError] = useState<string | null>(null)
  const audioRef = useRef<HTMLAudioElement | null>(null)

  // Seçim yoksa ya da Gemini sesi değilse varsayılanları kaydet (oluştur düğmesi seçim ister).
  useEffect(() => {
    if (state.voices.maleVoiceId !== maleVoice || state.voices.femaleVoiceId !== femaleVoice) {
      setVoices({ maleVoiceId: maleVoice, femaleVoiceId: femaleVoice })
    }
  }, [state.voices.maleVoiceId, state.voices.femaleVoiceId, maleVoice, femaleVoice, setVoices])

  useEffect(() => () => {
    audioRef.current?.pause()
  }, [])

  const stopPreview = () => {
    audioRef.current?.pause()
    audioRef.current = null
    setPreviewing(null)
  }

  const handleChange = (role: Role, voiceId: string) => {
    stopPreview()
    setVoices(role === 'male'
      ? { maleVoiceId: voiceId, femaleVoiceId: femaleVoice }
      : { maleVoiceId: maleVoice, femaleVoiceId: voiceId })
  }

  const handlePreview = async (role: Role) => {
    if (previewing === role) {
      stopPreview()
      return
    }
    stopPreview()
    setError(null)
    setLoading(role)
    try {
      const url = await generateGeminiVoicePreview(role === 'male' ? maleVoice : femaleVoice, role)
      const audio = new Audio(url)
      audio.addEventListener('ended', () => {
        if (audioRef.current === audio) stopPreview()
      })
      audioRef.current = audio
      setPreviewing(role)
      await audio.play()
    } catch (previewError) {
      console.error('Ses önizleme hatası:', previewError)
      // Sunucunun mesajı (ör. kota dolu) varsa onu göster.
      setError(previewError instanceof Error && previewError.message ? previewError.message : 'Ses örneği şu an çalınamadı.')
      stopPreview()
    } finally {
      setLoading(null)
    }
  }

  return (
    <div className="mt-6 p-4 bg-gray-800 rounded-lg">
      <h3 className="font-medium mb-3">Sunucu sesleri</h3>
      <div className="grid gap-4 sm:grid-cols-2">
        {ROLES.map(({ role, label, gender, accent }) => {
          const value = role === 'male' ? maleVoice : femaleVoice
          const busy = loading === role
          return (
            <div key={role}>
              <label htmlFor={`voice-${role}`} className={`block text-sm mb-1 ${accent}`}>{label}</label>
              <div className="flex gap-2">
                <select
                  id={`voice-${role}`}
                  value={value}
                  onChange={(e) => handleChange(role, e.target.value)}
                  className="flex-1 min-w-0 px-3 py-2 rounded-lg bg-dark border border-gray-700 focus:outline-none focus:border-primary text-sm"
                >
                  {GEMINI_VOICES.filter((voice) => voice.gender === gender).map((voice) => (
                    <option key={voice.id} value={voice.id}>{voice.name} — {voice.description}</option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => handlePreview(role)}
                  disabled={busy}
                  aria-label={previewing === role ? `${label} örneğini durdur` : `${label} örneğini dinle`}
                  className="px-3 rounded-lg border border-gray-700 hover:border-primary disabled:opacity-50"
                >
                  {busy ? <Loader size={16} className="animate-spin" /> : previewing === role ? <Pause size={16} /> : <Play size={16} />}
                </button>
              </div>
            </div>
          )
        })}
      </div>
      {error && <p className="mt-3 text-sm text-red-400">{error}</p>}
    </div>
  )
}
