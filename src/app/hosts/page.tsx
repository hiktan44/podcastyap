'use client'

import { Users, Search, Star, Filter, ChevronDown } from 'lucide-react'

export default function HostsPage() {
  const hosts = [
    {
      id: 1,
      name: "Mehmet Yılmaz",
      expertise: "Teknoloji, Bilim",
      rating: 4.8,
      experience: "8 yıl",
      image: "https://randomuser.me/api/portraits/men/1.jpg"
    },
    {
      id: 2,
      name: "Ayşe Kaya",
      expertise: "İş Dünyası, Kişisel Gelişim",
      rating: 4.9,
      experience: "10 yıl",
      image: "https://randomuser.me/api/portraits/women/1.jpg"
    },
    {
      id: 3,
      name: "Ali Demir",
      expertise: "Spor, Sağlık",
      rating: 4.7,
      experience: "5 yıl",
      image: "https://randomuser.me/api/portraits/men/2.jpg"
    },
    {
      id: 4,
      name: "Zeynep Şahin",
      expertise: "Sanat, Edebiyat",
      rating: 4.6,
      experience: "7 yıl",
      image: "https://randomuser.me/api/portraits/women/2.jpg"
    },
    {
      id: 5,
      name: "Kerem Aydın",
      expertise: "Ekonomi, Finans",
      rating: 4.9,
      experience: "12 yıl",
      image: "https://randomuser.me/api/portraits/men/3.jpg"
    },
    {
      id: 6,
      name: "Elif Yıldız",
      expertise: "Teknoloji, Girişimcilik",
      rating: 4.7,
      experience: "6 yıl",
      image: "https://randomuser.me/api/portraits/women/3.jpg"
    },
  ];

  return (
    <div className="max-w-5xl mx-auto">
      <div className="flex items-center justify-between mb-8">
        <h1 className="text-3xl font-bold">Podcast Sunucuları</h1>
        <div className="relative">
          <input
            type="text"
            placeholder="Sunucu ara..."
            className="pl-10 pr-4 py-2 bg-secondary border border-gray-700 rounded-lg focus:outline-none focus:border-primary"
          />
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" size={18} />
        </div>
      </div>

      <div className="bg-secondary p-6 rounded-lg mb-8">
        <h2 className="text-xl font-semibold mb-4">Profesyonel Sunucularla Çalışın</h2>
        <p className="text-gray-300 mb-4">
          Profesyonel podcast sunucularıyla çalışarak içeriğinizin kalitesini artırın. 
          Farklı sektörlerde uzmanlaşmış, deneyimli sunuculardan yararlanabilirsiniz.
        </p>
        <div className="flex flex-wrap gap-4 mt-6">
          <button className="flex items-center gap-2 px-4 py-2 bg-dark rounded-lg text-sm hover:bg-gray-800">
            <Filter size={16} />
            <span>Filtrele</span>
            <ChevronDown size={14} />
          </button>
          <button className="px-4 py-2 bg-dark rounded-lg text-sm hover:bg-gray-800">Teknoloji</button>
          <button className="px-4 py-2 bg-dark rounded-lg text-sm hover:bg-gray-800">İş Dünyası</button>
          <button className="px-4 py-2 bg-dark rounded-lg text-sm hover:bg-gray-800">Sağlık</button>
          <button className="px-4 py-2 bg-dark rounded-lg text-sm hover:bg-gray-800">Sanat</button>
          <button className="px-4 py-2 bg-dark rounded-lg text-sm hover:bg-gray-800">Spor</button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mb-8">
        {hosts.map((host) => (
          <div key={host.id} className="bg-secondary rounded-lg overflow-hidden hover:shadow-md transition-all">
            <div className="aspect-video bg-gray-800 overflow-hidden relative">
              <img 
                src={host.image} 
                alt={host.name} 
                className="w-full h-full object-cover"
                onError={(e) => { 
                  e.currentTarget.src = 'https://via.placeholder.com/300x200?text=Sunucu+Resmi'; 
                }}
              />
            </div>
            <div className="p-4">
              <h3 className="text-lg font-medium mb-1">{host.name}</h3>
              <p className="text-gray-400 text-sm mb-2">{host.expertise}</p>
              <div className="flex items-center justify-between mt-3">
                <div className="flex items-center gap-1">
                  <Star size={16} className="text-yellow-500 fill-yellow-500" />
                  <span className="text-sm">{host.rating.toFixed(1)}</span>
                </div>
                <span className="text-sm text-gray-400">{host.experience} deneyim</span>
              </div>
              <button className="w-full mt-4 py-2 border border-primary text-primary rounded hover:bg-primary hover:text-black transition-colors">
                Profili Görüntüle
              </button>
            </div>
          </div>
        ))}
      </div>

      <div className="flex justify-center">
        <button className="px-6 py-2 border border-gray-700 rounded-lg hover:border-primary text-gray-300 hover:text-primary transition-colors">
          Daha Fazla Göster
        </button>
      </div>
    </div>
  )
} 