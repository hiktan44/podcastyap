'use client'

import { TrendingUp, Star, BarChart, Braces, Layers, Users, ArrowRight } from 'lucide-react'
import Link from 'next/link'

export default function HumeAIPage() {
  const features = [
    {
      title: "Duygusal Analiz",
      description: "İçeriğinizin dinleyicilerde uyandırabileceği duyguları analiz edin",
      icon: BarChart
    },
    {
      title: "Ses Karakteri Yönetimi",
      description: "AI sesleri, duygu ve ton açısından özelleştirin",
      icon: Layers
    },
    {
      title: "Dinleyici Etkileşimi Tahminleri",
      description: "İçeriğinizin hangi demografik grupları daha çok etkileyeceğini öğrenin",
      icon: Users
    },
    {
      title: "İçerik Optimizasyonu",
      description: "Dinleyici etkileşimini en üst düzeye çıkarmak için öneriler alın",
      icon: TrendingUp
    }
  ];
  
  return (
    <div className="max-w-5xl mx-auto">
      <div className="flex items-center justify-between mb-8">
        <h1 className="text-3xl font-bold">Hume AI</h1>
      </div>

      <div className="bg-gradient-to-r from-blue-900/30 to-purple-900/30 rounded-lg p-8 mb-10 border border-blue-500/20">
        <div className="flex flex-col md:flex-row gap-8 items-center">
          <div className="flex-1">
            <div className="inline-block px-3 py-1 rounded-full bg-blue-500/20 text-blue-400 text-sm font-medium mb-4">
              YAPAY ZEKA & DUYGUSAL ANALİZ
            </div>
            <h2 className="text-2xl md:text-3xl font-bold mb-4">Duygu Odaklı Podcast Oluşturma</h2>
            <p className="text-gray-300 mb-6">
              Hume AI entegrasyonu ile podcastlerinizi duygu analizleriyle zenginleştirin. 
              İçeriğinizin dinleyiciler üzerindeki duygusal etkisini ölçün ve optimize edin.
            </p>
            <div className="flex items-center gap-4">
              <Link href="/create-podcast" className="primary-btn flex items-center gap-2">
                <span>Şimdi Deneyin</span>
                <ArrowRight size={16} />
              </Link>
              <button className="px-4 py-2 border border-gray-700 text-gray-300 rounded-lg hover:border-primary hover:text-primary transition-colors">
                Daha Fazla Bilgi
              </button>
            </div>
          </div>
          <div className="w-full md:w-[300px] aspect-square bg-gradient-to-br from-blue-600/20 to-purple-600/20 rounded-lg flex items-center justify-center relative overflow-hidden">
            <div className="absolute inset-0 flex items-center justify-center opacity-10">
              <div className="w-full h-full bg-[url('https://images.unsplash.com/photo-1521567097888-2c5fc40a8660')] bg-cover bg-center"></div>
            </div>
            <div className="z-10 text-center p-4">
              <Braces size={80} className="mx-auto mb-4 text-blue-400 opacity-40" />
              <h3 className="text-xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-blue-400 to-purple-400">
                Duygusal Analiz
              </h3>
            </div>
          </div>
        </div>
      </div>

      <div className="mb-12">
        <h2 className="text-2xl font-bold mb-8">Hume AI Özellikleri</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {features.map((feature, index) => {
            const Icon = feature.icon;
            return (
              <div key={index} className="bg-secondary p-6 rounded-lg hover:shadow-md transition-all">
                <div className="flex items-center gap-4 mb-4">
                  <div className="w-12 h-12 rounded-lg bg-blue-500/20 flex items-center justify-center">
                    <Icon className="text-blue-400" size={24} />
                  </div>
                  <h3 className="text-lg font-medium">{feature.title}</h3>
                </div>
                <p className="text-gray-300 ml-16">{feature.description}</p>
              </div>
            );
          })}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mb-12">
        <div className="bg-secondary p-6 rounded-lg">
          <h2 className="text-xl font-bold mb-4">Duygu Analizinin Faydaları</h2>
          <ul className="space-y-3">
            {[
              "Dinleyici bağlılığını artırır",
              "İçeriğinizin duygusal tonunu optimize eder",
              "Hedef kitlenize göre içerik uyarlamanıza yardımcı olur",
              "Daha etkileşimli podcast'ler oluşturmanızı sağlar",
              "İçeriğinizin etkisini ölçmenize olanak tanır"
            ].map((item, index) => (
              <li key={index} className="flex items-start gap-3">
                <Star size={18} className="text-yellow-500 mt-0.5 flex-shrink-0" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>
        
        <div className="bg-secondary p-6 rounded-lg">
          <h2 className="text-xl font-bold mb-4">Nasıl Çalışır?</h2>
          <div className="space-y-4">
            <p className="text-gray-300 mb-4">
              Hume AI, metninizi ve ses dosyalarınızı analiz ederek duygusal içeriği değerlendirir
              ve dinleyicilerinizde uyandıracağı tepkileri tahmin eder.
            </p>
            
            <div className="bg-dark p-4 rounded-lg">
              <h3 className="font-medium mb-2 text-blue-400">Duygu Spektrumu Analizi</h3>
              <div className="grid grid-cols-5 gap-2 mb-4">
                <div className="h-4 bg-red-500/70 rounded-l-full"></div>
                <div className="h-4 bg-yellow-500/70"></div>
                <div className="h-4 bg-green-500/70"></div>
                <div className="h-4 bg-blue-500/70"></div>
                <div className="h-4 bg-purple-500/70 rounded-r-full"></div>
              </div>
              <div className="flex justify-between text-xs text-gray-400">
                <span>Öfke</span>
                <span>Neşe</span>
                <span>Sakinlik</span>
                <span>Üzüntü</span>
                <span>Şaşkınlık</span>
              </div>
            </div>
            
            <p className="text-gray-300">
              Analiz sonuçlarına göre içeriğinizi düzenleyin veya AI'ın önerdiği 
              optimize edilmiş versiyonu kullanın.
            </p>
          </div>
        </div>
      </div>

      <div className="bg-blue-900/20 rounded-lg p-6 border border-blue-500/30 text-center">
        <h2 className="text-xl font-bold mb-4">Duygusal Analiz ile Podcastlerinizi Geliştirin</h2>
        <p className="text-gray-300 mb-6 max-w-2xl mx-auto">
          İzleyicilerinizle daha derin bir duygusal bağ kurun. Hume AI teknolojisiyle
          desteklenen duygusal analiz özelliklerini kullanarak podcast'lerinizi optimize edin.
        </p>
        <Link href="/create-podcast" className="primary-btn inline-flex items-center gap-2">
          <span>Hemen Deneyin</span>
          <ArrowRight size={16} />
        </Link>
      </div>
    </div>
  )
} 