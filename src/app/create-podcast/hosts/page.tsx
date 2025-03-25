'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { Mic, ArrowRight, ArrowLeft } from 'lucide-react'
import { usePodcastContext } from '@/context/PodcastContext'

export default function PodcastHostsPage() {
  const router = useRouter()
  const { state, setHostPersonalities } = usePodcastContext()
  
  const [maleDescription, setMaleDescription] = useState(state.hostPersonalities.male)
  const [femaleDescription, setFemaleDescription] = useState(state.hostPersonalities.female)

  useEffect(() => {
    // Context'teki değerleri lokal state'e yükle
    setMaleDescription(state.hostPersonalities.male)
    setFemaleDescription(state.hostPersonalities.female)
  }, [state.hostPersonalities])

  const handleNextClick = () => {
    // State'i güncelle ve sonraki adıma geç
    setHostPersonalities({
      male: maleDescription,
      female: femaleDescription
    })
    router.push('/create-podcast/voices')
  }

  const handleBackClick = () => {
    router.push('/create-podcast/duration')
  }

  return (
    <div className="max-w-2xl mx-auto">
      <div className="flex items-center justify-between mb-8">
        <h1 className="text-3xl font-bold">Sunucu Kişilikleri</h1>
        <div className="flex items-center text-gray-400">
          <Mic className="mr-2" size={18} />
          <span>Adım 2/5</span>
        </div>
      </div>

      <div className="bg-secondary rounded-lg p-6 mb-8">
        <h2 className="text-xl font-medium mb-2">Podcast sunucularının kişiliklerini ve uzmanlık alanlarını tanımlayın</h2>
        <p className="text-gray-300 mb-6">
          Yapay zeka, tanımladığınız kişilik özelliklerine ve uzmanlık alanlarına uygun bir diyalog oluşturacaktır.
          Ne kadar detaylı tanımlarsanız, oluşturulan podcast o kadar gerçekçi olacaktır.
        </p>

        <div className="space-y-6">
          <div>
            <label className="block text-lg font-medium mb-3 text-purple-400">Erkek Sunucu Kişiliği</label>
            <textarea
              value={maleDescription}
              onChange={(e) => setMaleDescription(e.target.value)}
              placeholder="30 yıllık teknoloji gazetecisi, derin teknoloji bilgisi ve analitik bakış açısı..."
              className="w-full h-32 px-4 py-3 rounded-lg bg-gray-800 border border-gray-700 focus:outline-none focus:border-primary resize-none"
            />
            <p className="mt-2 text-sm text-gray-400">
              Sunucunun mesleki geçmişi, konuşma tarzı, kişilik özellikleri, uzmanlık alanları gibi detayları belirtin.
            </p>
          </div>

          <div>
            <label className="block text-lg font-medium mb-3 text-pink-400">Kadın Sunucu Kişiliği</label>
            <textarea
              value={femaleDescription}
              onChange={(e) => setFemaleDescription(e.target.value)}
              placeholder="Yenilikçi teknoloji yorumcusu, güncel trendler konusunda uzman..."
              className="w-full h-32 px-4 py-3 rounded-lg bg-gray-800 border border-gray-700 focus:outline-none focus:border-primary resize-none"
            />
            <p className="mt-2 text-sm text-gray-400">
              Sunucunun mesleki geçmişi, konuşma tarzı, kişilik özellikleri, uzmanlık alanları gibi detayları belirtin.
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