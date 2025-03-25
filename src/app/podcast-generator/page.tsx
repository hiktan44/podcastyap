'use client'

import { Bot, FileText, Mic, FileUp, Clock, ArrowRight } from 'lucide-react'
import Link from 'next/link'

export default function PodcastGeneratorPage() {
  return (
    <div className="max-w-5xl mx-auto">
      <div className="flex items-center justify-between mb-8">
        <h1 className="text-3xl font-bold">AI Podcast Oluşturucu</h1>
      </div>

      <div className="bg-secondary rounded-lg p-8 mb-10">
        <div className="flex flex-col md:flex-row items-center gap-8">
          <div className="flex-1">
            <h2 className="text-2xl font-bold mb-4">İçeriklerinizi Podcast'e Dönüştürün</h2>
            <p className="text-gray-300 mb-6">
              PODCASTYAP'ın yapay zeka destekli araçlarıyla herhangi bir içeriği dakikalar içinde 
              profesyonel bir podcast'e dönüştürebilirsiniz. Sadece dönüştürmek istediğiniz 
              içeriği yükleyin veya girin, gerisini biz halledelim.
            </p>
            <div className="flex items-center gap-4">
              <Link href="/create-podcast" className="primary-btn flex items-center gap-2">
                <span>Podcast Oluştur</span>
                <ArrowRight size={16} />
              </Link>
              <button className="px-4 py-2 border border-gray-700 text-gray-300 rounded-lg hover:border-primary hover:text-primary transition-colors">
                Demo İzle
              </button>
            </div>
          </div>
          <div className="w-full md:w-[280px] flex-shrink-0 aspect-square bg-gray-800 rounded-lg flex items-center justify-center">
            <Bot size={120} className="text-primary opacity-40" />
          </div>
        </div>
      </div>

      <div className="mb-12">
        <h2 className="text-2xl font-bold mb-6">Nasıl Çalışır?</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="bg-secondary p-6 rounded-lg">
            <div className="w-12 h-12 bg-primary/20 rounded-full flex items-center justify-center mb-4">
              <FileUp className="text-primary" size={22} />
            </div>
            <h3 className="text-lg font-medium mb-2">1. İçeriği Yükle</h3>
            <p className="text-gray-300">
              Dönüştürmek istediğiniz içeriği yükleyin. Metin dosyası, PDF, web sayfası URL'si 
              veya doğrudan metin girişi yapabilirsiniz.
            </p>
          </div>
          
          <div className="bg-secondary p-6 rounded-lg">
            <div className="w-12 h-12 bg-primary/20 rounded-full flex items-center justify-center mb-4">
              <Bot className="text-primary" size={22} />
            </div>
            <h3 className="text-lg font-medium mb-2">2. AI İşleme</h3>
            <p className="text-gray-300">
              Yapay zeka içeriğinizi analiz eder, önemli noktaları çıkarır ve podcast 
              formatında doğal bir diyaloğa dönüştürür.
            </p>
          </div>
          
          <div className="bg-secondary p-6 rounded-lg">
            <div className="w-12 h-12 bg-primary/20 rounded-full flex items-center justify-center mb-4">
              <Mic className="text-primary" size={22} />
            </div>
            <h3 className="text-lg font-medium mb-2">3. Sesli Podcast</h3>
            <p className="text-gray-300">
              Metin, gerçekçi AI sesleriyle seslendirilir. Farklı konuşmacılar ve 
              ses tonlamalarıyla profesyonel bir podcast elde edersiniz.
            </p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mb-12">
        <div className="bg-secondary p-6 rounded-lg">
          <h2 className="text-xl font-bold mb-4 flex items-center gap-2">
            <FileText className="text-primary" size={20} />
            <span>İçerik Kaynakları</span>
          </h2>
          <ul className="space-y-3">
            {[
              "Blog yazıları ve makaleler",
              "PDF dokümanları ve e-kitaplar",
              "Web sayfaları ve online içerikler",
              "Haber metinleri",
              "Araştırma raporları",
              "Toplantı notları",
              "Eğitim materyalleri"
            ].map((item, index) => (
              <li key={index} className="flex items-center gap-2">
                <div className="w-2 h-2 rounded-full bg-primary"></div>
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>
        
        <div className="bg-secondary p-6 rounded-lg">
          <h2 className="text-xl font-bold mb-4 flex items-center gap-2">
            <Clock className="text-primary" size={20} />
            <span>Zaman Kazanın</span>
          </h2>
          <div className="space-y-4">
            <p className="text-gray-300">
              Geleneksel podcast üretimi saatler, hatta günler sürebilir. AI Podcast Oluşturucu ile:
            </p>
            <div className="grid grid-cols-2 gap-4">
              <div className="bg-dark p-4 rounded-lg">
                <h3 className="font-medium mb-1">Geleneksel Yöntem</h3>
                <p className="text-sm text-gray-400">4+ saat çalışma süresi</p>
                <ul className="mt-2 text-sm space-y-1 text-gray-400">
                  <li>• Script hazırlama</li>
                  <li>• Kayıt ekipmanı kurulumu</li>
                  <li>• Ses kaydı</li>
                  <li>• Düzenleme ve düzeltme</li>
                </ul>
              </div>
              <div className="bg-dark p-4 rounded-lg border border-primary/20">
                <h3 className="font-medium mb-1 text-primary">AI ile</h3>
                <p className="text-sm text-primary/80">5-10 dakika</p>
                <ul className="mt-2 text-sm space-y-1 text-gray-300">
                  <li>• İçerik yükleme</li>
                  <li>• AI işleme</li>
                  <li>• Basit düzeltmeler</li>
                  <li>• Hazır podcast</li>
                </ul>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="bg-primary/10 rounded-lg p-6 border border-primary/30 text-center">
        <h2 className="text-xl font-bold mb-4">Hemen Başlayın</h2>
        <p className="text-gray-300 mb-6 max-w-2xl mx-auto">
          İlk podcast'inizi dakikalar içinde oluşturun. İster blog yazılarınızı, ister 
          eğitim materyallerinizi veya herhangi bir içeriğinizi podcast'e dönüştürün.
        </p>
        <Link href="/create-podcast" className="primary-btn inline-flex items-center gap-2">
          <span>Podcast Oluştur</span>
          <ArrowRight size={16} />
        </Link>
      </div>
    </div>
  )
} 