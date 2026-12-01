import type { Metadata } from 'next'
import { VideoPodcastDemo } from '@/components/landing/VideoPodcastDemo'
import VideoPodcastStudio from '@/components/features/VideoPodcastStudio'

export const metadata: Metadata = {
  title: 'Video Podcast Yap | Podcastyap',
  description: 'İki sunucu avatarı seç ve Türkçe senaryonu 1080p video podcast’e dönüştür.',
}

export default function VideoPodcastPage() {
  return (
    <div className="mx-auto max-w-6xl space-y-9 pb-12 pt-4">
      <header className="space-y-3">
        <h1 className="text-4xl font-bold md:text-5xl">Video podcast yap</h1>
        <p className="max-w-2xl text-lg text-gray-300">
          İki sunucu ve stüdyo görünümlerini seç. Senaryondaki konuşma sırasına göre kamera değişsin.
        </p>
      </header>
      <VideoPodcastStudio />
      <VideoPodcastDemo showAction={false} />
    </div>
  )
}
