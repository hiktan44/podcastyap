'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { Clock, ArrowRight, ArrowLeft } from 'lucide-react'
import { usePodcastContext } from '@/context/PodcastContext'

export default function PodcastDurationPage() {
  const router = useRouter()
  const { state, setDuration } = usePodcastContext()
  const [selectedDuration, setSelectedDuration] = useState(state.duration)
  
  const durationOptions = [
    { value: 5, label: "5 dakika" },
    { value: 10, label: "10 dakika" },
    { value: 15, label: "15 dakika" },
    { value: 20, label: "20 dakika" },
    { value: 25, label: "25 dakika" },
    { value: 30, label: "30 dakika" },
  ]

  useEffect(() => {
    // Context'teki değeri lokal state'e yükle
    setSelectedDuration(state.duration)
  }, [state.duration])

  const handleNextClick = () => {
    // State'i güncelle ve sonraki adıma geç
    setDuration(selectedDuration)
    router.push('/create-podcast/hosts')
  }

  const handleBackClick = () => {
    router.push('/create-podcast')
  }

  const getWordLimits = (durationInMinutes: number) => {
    const avgWordsPerMinute = 150
    const targetWords = durationInMinutes * avgWordsPerMinute
    
    return {
      min: Math.floor(targetWords * 0.9),
      max: Math.ceil(targetWords * 1.25),
      target: targetWords,
    }
  }

  return (
    <div className="max-w-2xl mx-auto">
      <div className="flex items-center justify-between mb-8">
        <h1 className="text-3xl font-bold">Podcast Süresi</h1>
        <div className="flex items-center text-gray-400">
          <Clock className="mr-2" size={18} />
          <span>Adım 1/5</span>
        </div>
      </div>

      <div className="bg-secondary rounded-lg p-6 mb-8">
        <h2 className="text-xl font-medium mb-2">Oluşturulacak podcast'in hedef süresini seçin</h2>
        <p className="text-gray-300 mb-6">
          Seçtiğiniz süre, oluşturulacak podcast'in yaklaşık uzunluğunu belirler. 
          Bu değer, yapay zeka tarafından oluşturulacak metin miktarını etkiler.
        </p>

        <div className="mb-6">
          <div className="flex items-center space-x-4 mb-4">
            <Clock className="h-5 w-5 text-primary" />
            <select
              value={selectedDuration}
              onChange={(e) => setSelectedDuration(parseInt(e.target.value))}
              className="w-[200px] px-4 py-2 rounded-lg bg-gray-800 border border-gray-700 focus:outline-none focus:border-primary"
            >
              {durationOptions.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>

          <div className="mt-4 p-4 bg-dark rounded-lg">
            <h3 className="text-lg font-medium mb-3">Tahmini Kelime Sayısı</h3>
            <div className="space-y-2 text-sm">
              {(() => {
                const { min, max, target } = getWordLimits(selectedDuration)
                return (
                  <>
                    <div className="flex justify-between">
                      <span className="text-gray-400">Hedef:</span>
                      <span className="font-medium">{target} kelime</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-400">Kabul edilebilir aralık:</span>
                      <span className="font-medium">{min} - {max} kelime</span>
                    </div>
                  </>
                )
              })()}
            </div>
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