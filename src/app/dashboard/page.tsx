'use client'

import { Download, Mic, Play, Share2, TrendingUp, Users } from "lucide-react"

export default function DashboardPage() {
  return (
    <div className="space-y-8">
      <div className="flex justify-between items-center">
        <h1 className="text-3xl font-bold">Dashboard</h1>
        <div className="flex gap-2">
          <button className="border border-gray-700 hover:border-primary text-white py-2 px-4 rounded-lg flex items-center gap-2">
            <Download size={16} />
            <span>Rapor İndir</span>
          </button>
          <button className="primary-btn flex items-center gap-2">
            <Mic size={16} />
            <span>Yeni Podcast</span>
          </button>
        </div>
      </div>

      {/* Analytics Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        {[
          { title: 'Toplam Podcast', value: '24', icon: Mic, trend: '+3', color: 'bg-blue-500' },
          { title: 'Dinleyiciler', value: '8,432', icon: Users, trend: '+12%', color: 'bg-green-500' },
          { title: 'İndirilenler', value: '1,543', icon: Download, trend: '+8%', color: 'bg-purple-500' },
          { title: 'Paylaşımlar', value: '642', icon: Share2, trend: '+32%', color: 'bg-orange-500' },
        ].map((card, index) => (
          <div key={index} className="bg-secondary rounded-lg p-6">
            <div className="flex justify-between">
              <div>
                <p className="text-gray-400 text-sm mb-1">{card.title}</p>
                <h3 className="text-2xl font-bold">{card.value}</h3>
              </div>
              <div className={`w-10 h-10 rounded-lg ${card.color} flex items-center justify-center`}>
                <card.icon size={20} color="white" />
              </div>
            </div>
            <div className="flex items-center gap-1 mt-3 text-xs">
              <TrendingUp size={12} className="text-green-400" />
              <span className="text-green-400">{card.trend}</span>
              <span className="text-gray-400 ml-1">son 7 günde</span>
            </div>
          </div>
        ))}
      </div>

      {/* Charts Section */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-secondary rounded-lg p-6">
          <h3 className="text-lg font-medium mb-6">Haftalık Dinleyici İstatistikleri</h3>
          <div className="h-64 flex items-end gap-2">
            {[35, 45, 30, 60, 80, 65, 45].map((height, i) => (
              <div key={i} className="flex-1 h-full flex flex-col items-center">
                {/* Çubuk alanı yüksekliği doldurur; yüzde yükseklikler buna göre hesaplanır. */}
                <div className="w-full flex-1 flex items-end">
                  <div className="w-full bg-gray-800 rounded-t-sm flex items-end" style={{ height: `${height}%` }}>
                    <div className="w-full bg-primary rounded-t-sm" style={{ height: '70%' }}></div>
                  </div>
                </div>
                <div className="text-xs text-gray-400 mt-2">{['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz'][i]}</div>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-secondary rounded-lg p-6">
          <h3 className="text-lg font-medium mb-4">En Popüler Podcastler</h3>
          <div className="space-y-4">
            {[
              { title: 'Yapay Zeka Gelişmeleri', plays: '2.4K', duration: '32:15', trend: 'up' },
              { title: 'Web Geliştirme İpuçları', plays: '1.8K', duration: '45:22', trend: 'up' },
              { title: 'Tasarım Prensipleri', plays: '1.2K', duration: '28:05', trend: 'down' },
              { title: 'Mobil Uygulama Trendleri', plays: '952', duration: '35:45', trend: 'up' },
            ].map((podcast, index) => (
              <div key={index} className="flex items-center justify-between py-2 px-3 hover:bg-gray-800 rounded-lg cursor-pointer transition-colors">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-gray-700 rounded-lg flex items-center justify-center">
                    <Play size={16} className="text-primary" />
                  </div>
                  <div>
                    <h4 className="font-medium">{podcast.title}</h4>
                    <div className="flex items-center gap-2 text-xs text-gray-400">
                      <span>{podcast.plays} dinlenme</span>
                      <span>•</span>
                      <span>{podcast.duration}</span>
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <TrendingUp size={16} className={podcast.trend === 'up' ? 'text-green-400' : 'text-red-400'} />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Recent Activity */}
      <div className="bg-secondary rounded-lg p-6">
        <h3 className="text-lg font-medium mb-4">Son Aktiviteler</h3>
        <div className="space-y-4">
          {[
            { action: 'Yeni podcast oluşturuldu', title: 'Teknoloji Dünyasındaki Son Gelişmeler', time: '2 saat önce' },
            { action: 'Podcast düzenlendi', title: 'Mobil Uygulama Trendleri', time: '5 saat önce' },
            { action: 'Yeni ses profili eklendi', title: 'Mert (Erkek, Türkçe)', time: '1 gün önce' },
            { action: 'Podcast yayınlandı', title: 'Web Geliştirme İpuçları', time: '2 gün önce' },
          ].map((activity, index) => (
            <div key={index} className="py-3 px-4 border-b border-gray-700 last:border-0">
              <div className="flex justify-between">
                <div>
                  <p className="text-sm text-gray-300">{activity.action}</p>
                  <p className="font-medium">{activity.title}</p>
                </div>
                <span className="text-sm text-gray-400">{activity.time}</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
} 