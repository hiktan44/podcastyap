'use client'

import { Bookmark, Search, Filter, ChevronDown, Play, Clock, Heart, Share2 } from 'lucide-react'

interface PodcastCardData {
  id: number
  title: string
  category: string
  image: string
  duration: string
  likes: number
  date: string
}

export default function ExplorePage() {
  const featuredPodcasts = [
    {
      id: 1,
      title: "Teknoloji Dünyasında Yapay Zeka",
      category: "Teknoloji",
      image: "https://source.unsplash.com/random/300x200?tech",
      duration: "18:42",
      likes: 324,
      date: "2 gün önce"
    },
    {
      id: 2,
      title: "İş Dünyasında Değişen Trendler",
      category: "İş",
      image: "https://source.unsplash.com/random/300x200?business",
      duration: "24:15",
      likes: 189,
      date: "1 hafta önce"
    },
    {
      id: 3,
      title: "Sağlıklı Yaşam ve Beslenme",
      category: "Sağlık",
      image: "https://source.unsplash.com/random/300x200?health",
      duration: "32:07",
      likes: 276,
      date: "3 gün önce"
    }
  ];

  const trendingPodcasts = [
    {
      id: 4,
      title: "Web Geliştirmenin Geleceği",
      category: "Yazılım",
      image: "https://source.unsplash.com/random/300x200?code",
      duration: "22:30",
      likes: 412,
      date: "5 gün önce"
    },
    {
      id: 5,
      title: "NFT ve Kripto Paraların Yükselişi",
      category: "Kripto",
      image: "https://source.unsplash.com/random/300x200?crypto",
      duration: "27:18",
      likes: 521,
      date: "2 gün önce"
    },
    {
      id: 6,
      title: "Modern Pazarlama Stratejileri",
      category: "Pazarlama",
      image: "https://source.unsplash.com/random/300x200?marketing",
      duration: "19:45",
      likes: 198,
      date: "1 gün önce"
    }
  ];

  const popularCategories = [
    { name: "Teknoloji", count: 153 },
    { name: "İş", count: 128 },
    { name: "Sağlık", count: 97 },
    { name: "Bilim", count: 86 },
    { name: "Eğitim", count: 74 },
    { name: "Sanat", count: 68 },
    { name: "Spor", count: 63 },
    { name: "Finans", count: 59 }
  ];

  const renderPodcastCard = (podcast: PodcastCardData) => (
    <div key={podcast.id} className="bg-secondary rounded-lg overflow-hidden group hover:shadow-md transition-all">
      <div className="aspect-video bg-gray-800 overflow-hidden relative">
{/* Kapak görseli: eski rastgele görsel servisi (source.unsplash.com) kapandığı için kırık resim çıkıyordu. */}
        <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-primary/30 via-gray-800 to-gray-900 transition-transform group-hover:scale-105" aria-hidden="true">
          <span className="text-4xl font-bold text-primary/80">{podcast.category.slice(0, 1)}</span>
        </div>
        <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
          <button className="w-12 h-12 rounded-full bg-primary text-primary-foreground flex items-center justify-center transform scale-90 group-hover:scale-100 transition-transform">
            <Play className="ml-1" />
          </button>
        </div>
        <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/70 to-transparent p-4">
          <span className="text-xs px-2 py-1 rounded bg-primary/90 text-black font-medium">{podcast.category}</span>
        </div>
      </div>
      <div className="p-4">
        <h3 className="text-lg font-medium mb-1 line-clamp-2">{podcast.title}</h3>
        <div className="flex items-center justify-between mt-3 text-sm text-gray-400">
          <div className="flex items-center gap-1">
            <Clock size={14} />
            <span>{podcast.duration}</span>
          </div>
          <div className="flex items-center gap-1">
            <Heart size={14} className="text-red-500" />
            <span>{podcast.likes}</span>
          </div>
          <div className="flex items-center gap-1">
            <span>{podcast.date}</span>
          </div>
        </div>
        <div className="flex items-center justify-between mt-4">
          <button className="p-2 text-gray-400 hover:text-primary rounded-full hover:bg-gray-800 transition-colors">
            <Heart size={18} />
          </button>
          <button className="p-2 text-gray-400 hover:text-primary rounded-full hover:bg-gray-800 transition-colors">
            <Bookmark size={18} />
          </button>
          <button className="p-2 text-gray-400 hover:text-primary rounded-full hover:bg-gray-800 transition-colors">
            <Share2 size={18} />
          </button>
          <button className="px-3 py-1 rounded-full bg-primary/20 text-primary text-sm hover:bg-primary/30 transition-colors">
            Dinle
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="max-w-5xl mx-auto">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8">
        <h1 className="text-3xl font-bold">Podcastleri Keşfet</h1>
        <div className="flex items-center gap-3">
          <div className="relative">
            <input
              type="text"
              placeholder="Podcast ara..."
              className="pl-10 pr-4 py-2 bg-secondary border border-gray-700 rounded-lg focus:outline-none focus:border-primary"
            />
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" size={18} />
          </div>
          <button className="flex items-center gap-2 p-2 bg-secondary border border-gray-700 rounded-lg hover:border-primary transition-colors">
            <Filter size={18} />
            <span className="hidden md:inline">Filtrele</span>
            <ChevronDown size={16} />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-3 gap-6 md:gap-8">
        <div className="md:col-span-2">
          <div className="mb-10">
            <h2 className="text-2xl font-bold mb-6">Öne Çıkan Podcastler</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
              {featuredPodcasts.map(renderPodcastCard)}
            </div>
          </div>

          <div>
            <h2 className="text-2xl font-bold mb-6">Trend Podcastler</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
              {trendingPodcasts.map(renderPodcastCard)}
            </div>
          </div>
        </div>

        <div className="md:col-span-1">
          <div className="bg-secondary rounded-lg p-6 sticky top-4">
            <h2 className="text-xl font-bold mb-4">Popüler Kategoriler</h2>
            <div className="space-y-2">
              {popularCategories.map((category) => (
                <div key={category.name} className="flex items-center justify-between p-3 hover:bg-dark rounded-lg transition-colors cursor-pointer">
                  <span>{category.name}</span>
                  <span className="text-sm px-2 py-1 rounded bg-dark text-gray-400">{category.count}</span>
                </div>
              ))}
            </div>
            <button className="w-full mt-4 py-2 border border-gray-700 text-gray-300 rounded-lg hover:border-primary hover:text-primary transition-colors">
              Tüm Kategoriler
            </button>
          </div>
        </div>
      </div>
    </div>
  )
} 