'use client'

import { useRouter } from 'next/navigation'
import { ArrowRight, Clock, Mic, Settings, FileText, FileType, Volume2 } from 'lucide-react'

export default function CreatePodcastPage() {
  const router = useRouter()

  const steps = [
    {
      title: 'Podcast Süresi',
      description: 'Oluşturulacak podcast\'in hedef süresini seçin',
      icon: Clock,
      path: '/create-podcast/duration'
    },
    {
      title: 'Sunucu Kişilikleri',
      description: 'Podcast sunucularının kişiliklerini ve uzmanlık alanlarını tanımlayın',
      icon: Mic,
      path: '/create-podcast/hosts'
    },
    {
      title: 'Ses Seçimi',
      description: 'Podcast sunucuları için uygun sesleri seçin',
      icon: Volume2,
      path: '/create-podcast/voices'
    },
    {
      title: 'Ses Ayarları',
      description: 'Konuşma hızı, ton ve vurgu ayarlarını yapın',
      icon: Settings,
      path: '/create-podcast/settings'
    },
    {
      title: 'İçerik Yükleme',
      description: 'Dosya yükleyin, URL girin veya metin yazın',
      icon: FileText,
      path: '/create-podcast/content'
    },
    {
      title: 'Konuşma Metni',
      description: 'Podcast için oluşturulan konuşma metnini düzenleyin',
      icon: FileType,
      path: '/create-podcast/script'
    }
  ]

  return (
    <div className="max-w-4xl mx-auto">
      <h1 className="text-3xl font-bold mb-8">Podcast Oluşturma</h1>
      
      <div className="bg-secondary rounded-lg p-6 mb-8">
        <h2 className="text-xl font-medium mb-4">Kolay Adımlarla Podcast Oluşturun</h2>
        <p className="text-gray-300 mb-6">
          Profesyonel podcast oluşturmak için adımları takip edin. Tüm süreç 5 basit adımdan oluşmaktadır.
          İstediğiniz zaman önceki adımlara dönebilir veya düzenlemeler yapabilirsiniz.
        </p>
        <button 
          onClick={() => router.push(steps[0].path)}
          className="primary-btn flex items-center gap-2"
        >
          <span>Başla</span>
          <ArrowRight size={16} />
        </button>
      </div>
      
      <div className="space-y-4">
        {steps.map((step, index) => {
          const Icon = step.icon
          return (
            <div 
              key={index}
              className="flex gap-4 p-6 bg-secondary rounded-lg hover:bg-opacity-80 transition-colors cursor-pointer"
              onClick={() => router.push(step.path)}
            >
              <div className="flex items-center justify-center h-12 w-12 rounded-full bg-primary/20 text-primary">
                <Icon size={24} />
              </div>
              <div className="flex-1">
                <h3 className="text-lg font-medium">{index + 1}. {step.title}</h3>
                <p className="text-gray-300">{step.description}</p>
              </div>
              <div className="flex items-center">
                <ArrowRight size={20} className="text-gray-400" />
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
} 