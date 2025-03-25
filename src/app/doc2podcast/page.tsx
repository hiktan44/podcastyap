'use client'

import { FileText, FileUp, Bot, Volume2, ArrowRight, Check } from 'lucide-react'
import Link from 'next/link'

export default function Doc2PodcastPage() {
  return (
    <div className="max-w-5xl mx-auto">
      <div className="flex items-center justify-between mb-8">
        <h1 className="text-3xl font-bold">Doc2Podcast</h1>
      </div>

      <div className="bg-gradient-to-r from-green-900/30 to-blue-900/30 rounded-lg p-8 mb-10 border border-green-500/20">
        <div className="flex flex-col md:flex-row gap-8 items-center">
          <div className="flex-1">
            <div className="inline-block px-3 py-1 rounded-full bg-green-500/20 text-green-400 text-sm font-medium mb-4">
              DÖKÜMAN DÖNÜŞTÜRÜCÜ
            </div>
            <h2 className="text-2xl md:text-3xl font-bold mb-4">Dokümanlarınızı Podcaste Dönüştürün</h2>
            <p className="text-gray-300 mb-6">
              Doc2Podcast, herhangi bir dokümanı profesyonel bir podcast formatına dönüştüren 
              AI destekli araçtır. PDF, Word, blog yazıları veya herhangi bir metin içeriğini 
              saniyeler içinde podcast diyaloğu ve ses dosyası haline getirin.
            </p>
            <div className="flex items-center gap-4">
              <Link href="/create-podcast" className="primary-btn flex items-center gap-2">
                <span>Doküman Yükle</span>
                <ArrowRight size={16} />
              </Link>
              <button className="px-4 py-2 border border-gray-700 text-gray-300 rounded-lg hover:border-primary hover:text-primary transition-colors">
                Nasıl Çalışır?
              </button>
            </div>
          </div>
          <div className="w-full md:w-[300px] aspect-square bg-gradient-to-br from-green-600/20 to-blue-600/20 rounded-lg flex items-center justify-center relative overflow-hidden">
            <div className="absolute inset-0 flex items-center justify-center opacity-10">
              <div className="w-full h-full bg-[url('https://images.unsplash.com/photo-1543286386-2e659306cd6c')] bg-cover bg-center"></div>
            </div>
            <div className="relative z-10 w-32 h-40 bg-dark/80 backdrop-blur-sm rounded-lg flex items-center justify-center shadow-lg transform -rotate-6">
              <FileText size={40} className="text-green-400" />
            </div>
            <div className="absolute bottom-6 right-6 w-20 h-20 bg-dark/80 backdrop-blur-sm rounded-full flex items-center justify-center shadow-lg">
              <Volume2 size={30} className="text-blue-400" />
            </div>
          </div>
        </div>
      </div>

      <div className="mb-12">
        <h2 className="text-2xl font-bold mb-6">Desteklenen Doküman Formatları</h2>
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-4">
          {[
            { format: "PDF", icon: "📄", color: "bg-red-500/20 text-red-400" },
            { format: "DOCX", icon: "📝", color: "bg-blue-500/20 text-blue-400" },
            { format: "TXT", icon: "📃", color: "bg-gray-500/20 text-gray-400" },
            { format: "MD", icon: "📑", color: "bg-yellow-500/20 text-yellow-400" },
            { format: "HTML", icon: "🌐", color: "bg-orange-500/20 text-orange-400" },
            { format: "URL", icon: "🔗", color: "bg-purple-500/20 text-purple-400" }
          ].map((item) => (
            <div key={item.format} className={`${item.color} p-4 rounded-lg text-center`}>
              <div className="text-3xl mb-2">{item.icon}</div>
              <div className="font-medium">{item.format}</div>
            </div>
          ))}
        </div>
      </div>

      <div className="mb-12">
        <h2 className="text-2xl font-bold mb-6">Nasıl Çalışır?</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="bg-secondary p-6 rounded-lg">
            <div className="w-12 h-12 bg-green-500/20 rounded-lg flex items-center justify-center mb-4">
              <FileUp className="text-green-400" size={22} />
            </div>
            <h3 className="text-lg font-medium mb-2">1. Doküman Yükle</h3>
            <p className="text-gray-300">
              Herhangi bir dosya formatında (PDF, DOCX, TXT) dokümanınızı yükleyin veya bir web 
              sayfası URL'si girin.
            </p>
          </div>
          
          <div className="bg-secondary p-6 rounded-lg">
            <div className="w-12 h-12 bg-blue-500/20 rounded-lg flex items-center justify-center mb-4">
              <Bot className="text-blue-400" size={22} />
            </div>
            <h3 className="text-lg font-medium mb-2">2. AI İle İşleme</h3>
            <p className="text-gray-300">
              Yapay zeka, dokümanınızı analiz eder ve içeriği podcast formatında 
              bir diyalog haline getirir.
            </p>
          </div>
          
          <div className="bg-secondary p-6 rounded-lg">
            <div className="w-12 h-12 bg-purple-500/20 rounded-lg flex items-center justify-center mb-4">
              <Volume2 className="text-purple-400" size={22} />
            </div>
            <h3 className="text-lg font-medium mb-2">3. Podcast İndir</h3>
            <p className="text-gray-300">
              Oluşturulan podcast diyaloğu AI seslerle seslendirilir ve indirilebilir 
              bir ses dosyası olarak hazırlanır.
            </p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mb-12">
        <div className="bg-secondary p-6 rounded-lg">
          <h2 className="text-xl font-bold mb-4">Neden Doc2Podcast Kullanmalısınız?</h2>
          <ul className="space-y-3">
            {[
              "İçeriklerinizi farklı formatlarda değerlendirin",
              "Blog yazılarınızı podcast'e dönüştürerek erişiminizi genişletin",
              "PDF raporlarını dinlenebilir içeriğe dönüştürün",
              "Web içeriklerini hızlıca podcast formatına aktarın",
              "Dokümanlarınıza sesli erişim sağlayın"
            ].map((item, index) => (
              <li key={index} className="flex items-start gap-3">
                <Check size={18} className="text-green-500 mt-0.5 flex-shrink-0" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>
        
        <div className="bg-secondary p-6 rounded-lg">
          <h2 className="text-xl font-bold mb-4">Kullanım Alanları</h2>
          <div className="grid grid-cols-2 gap-4">
            <div className="bg-dark p-4 rounded-lg">
              <h3 className="font-medium mb-2 flex items-center gap-2">
                <span className="w-6 h-6 bg-green-500/20 rounded-full flex items-center justify-center text-green-400 text-xs">1</span>
                <span>Eğitim</span>
              </h3>
              <p className="text-sm text-gray-400">Ders notlarını ve eğitim materyallerini podcast formatına dönüştürün</p>
            </div>
            
            <div className="bg-dark p-4 rounded-lg">
              <h3 className="font-medium mb-2 flex items-center gap-2">
                <span className="w-6 h-6 bg-blue-500/20 rounded-full flex items-center justify-center text-blue-400 text-xs">2</span>
                <span>Pazarlama</span>
              </h3>
              <p className="text-sm text-gray-400">Blog içeriklerinizi podcast formatıyla yeni kitlelere ulaştırın</p>
            </div>
            
            <div className="bg-dark p-4 rounded-lg">
              <h3 className="font-medium mb-2 flex items-center gap-2">
                <span className="w-6 h-6 bg-purple-500/20 rounded-full flex items-center justify-center text-purple-400 text-xs">3</span>
                <span>İş Dünyası</span>
              </h3>
              <p className="text-sm text-gray-400">Raporları ve sunumları podcast'e dönüştürerek zamandan tasarruf edin</p>
            </div>
            
            <div className="bg-dark p-4 rounded-lg">
              <h3 className="font-medium mb-2 flex items-center gap-2">
                <span className="w-6 h-6 bg-yellow-500/20 rounded-full flex items-center justify-center text-yellow-400 text-xs">4</span>
                <span>Araştırma</span>
              </h3>
              <p className="text-sm text-gray-400">Akademik çalışmaları dinlenebilir formata dönüştürün</p>
            </div>
          </div>
        </div>
      </div>

      <div className="bg-green-900/20 rounded-lg p-6 border border-green-500/30 text-center">
        <h2 className="text-xl font-bold mb-4">Dokümanlarınızı Hemen Podcast'e Dönüştürün</h2>
        <p className="text-gray-300 mb-6 max-w-2xl mx-auto">
          Doc2Podcast ile dokümanlarınızı yükleyin, birkaç ayar yapın ve profesyonel podcast'inizi indirin.
          Tüm süreç otomatik ve sadece birkaç dakika sürüyor.
        </p>
        <Link href="/create-podcast" className="primary-btn inline-flex items-center gap-2">
          <span>Podcast Oluştur</span>
          <ArrowRight size={16} />
        </Link>
      </div>
    </div>
  )
} 