'use client'

import { Headphones, Search } from 'lucide-react'

export default function PronunciationsPage() {
  return (
    <div className="max-w-5xl mx-auto">
      <div className="flex justify-between items-center mb-8">
        <h1 className="text-3xl font-bold">Telaffuz Kütüphanesi</h1>
        <div className="relative">
          <input
            type="text"
            placeholder="Kelime ara..."
            className="pl-10 pr-4 py-2 bg-secondary border border-gray-700 rounded-lg focus:outline-none focus:border-primary"
          />
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" size={18} />
        </div>
      </div>

      <div className="bg-secondary rounded-lg p-6 mb-6">
        <h2 className="text-xl font-semibold mb-4">Doğru Telaffuz Önemlidir</h2>
        <p className="text-gray-300 mb-4">
          Podcastlerde kelime telaffuzları anlaşılırlığı ve profesyonelliği doğrudan etkiler. 
          Telaffuz kütüphanemiz, özellikle teknik terimler, isimler ve yabancı kelimeler için 
          doğru telaffuzları bulmanızı sağlar.
        </p>
        <div className="flex items-center gap-3 bg-dark p-3 rounded-lg">
          <Headphones className="text-primary" size={24} />
          <p className="text-sm text-gray-400">
            Telaffuzları dinlemek için kelime arayın veya kategorilere göz atın.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
        {["Teknoloji", "Bilim", "İş Dünyası", "Sağlık", "Sanat", "Spor"].map((category) => (
          <div key={category} className="bg-secondary p-5 rounded-lg hover:bg-opacity-80 transition-colors cursor-pointer">
            <h3 className="text-lg font-medium mb-2">{category} Terimleri</h3>
            <p className="text-sm text-gray-400">
              {category} alanına özel terim ve isimlerin doğru telaffuzları
            </p>
          </div>
        ))}
      </div>

      <div className="bg-secondary rounded-lg p-6">
        <h2 className="text-xl font-semibold mb-4">Popüler Telaffuzlar</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
          {[
            "Ethereum", "PostgreSQL", "Python", "JavaScript", "Kubernetes", "GraphQL", 
            "Docker", "Nginx", "React", "Vue.js", "TensorFlow", "Jupyter"
          ].map((term) => (
            <div key={term} className="bg-dark p-4 rounded-lg flex items-center justify-between">
              <span>{term}</span>
              <button className="p-2 bg-gray-800 rounded-full hover:bg-primary/20 transition-colors">
                <Headphones size={16} className="text-primary" />
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
} 