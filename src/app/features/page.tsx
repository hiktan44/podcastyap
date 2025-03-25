'use client'

import { Check, Sparkles, Zap, Volume2, Bot, Globe, FileText, Bookmark } from 'lucide-react'

export default function FeaturesPage() {
  const features = [
    {
      id: 1,
      title: "AI Ses Sentezi",
      description: "Profesyonel kalitede gerçekçi sesler oluşturun. Erkek ve kadın seslerini dilediğiniz gibi özelleştirin.",
      icon: Volume2,
      category: "core"
    },
    {
      id: 2,
      title: "Çoklu Dil Desteği",
      description: "Podcastinizi birden fazla dilde yayınlayın. Otomatik çeviri ve seslendirme özellikleriyle global bir kitleye ulaşın.",
      icon: Globe,
      category: "core"
    },
    {
      id: 3,
      title: "AI İçerik Dönüşümü",
      description: "Dökümanları, makaleleri ve metinleri otomatik olarak podcast formatına dönüştürün.",
      icon: FileText,
      category: "core" 
    },
    {
      id: 4,
      title: "Gelişmiş Diyalog İşleme",
      description: "Yapay zeka, içeriğinizi iki sunucu arasında doğal bir diyaloğa dönüştürür.",
      icon: Bot,
      category: "core"
    },
    {
      id: 5,
      title: "Ses İyileştirme",
      description: "Otomatik ses dengeleme, gürültü azaltma ve ton iyileştirme ile stüdyo kalitesinde ses elde edin.",
      icon: Zap,
      category: "premium"
    },
    {
      id: 6,
      title: "Kişiselleştirilebilir Şablonlar",
      description: "Kendi podcast formatlarınızı oluşturun ve kaydedin. İçeriğinizi istediğiniz şablona dönüştürün.",
      icon: Bookmark,
      category: "premium"
    }
  ];

  return (
    <div className="max-w-5xl mx-auto">
      <div className="flex items-center justify-between mb-8">
        <h1 className="text-3xl font-bold">Platform Özellikleri</h1>
      </div>

      <div className="bg-secondary p-6 rounded-lg mb-10">
        <div className="flex items-start gap-4">
          <Sparkles className="text-primary mt-1" size={24} />
          <div>
            <h2 className="text-xl font-semibold mb-2">PODCASTYAP ile Podcast Oluşturmak Çok Kolay</h2>
            <p className="text-gray-300">
              Metin içeriklerini otomatik olarak podcast formatına dönüştüren AI destekli araçlarımızla 
              dakikalar içinde profesyonel podcastler oluşturun. Kayıt stüdyosuna, ekipmana veya teknik 
              bilgiye ihtiyaç duymadan, tamamen online olarak podcast yayınlayın.
            </p>
          </div>
        </div>
      </div>

      <div className="mb-12">
        <h2 className="text-2xl font-bold mb-6 flex items-center gap-2">
          <span>Temel Özellikler</span>
          <span className="text-sm font-normal px-3 py-1 bg-primary/20 text-primary rounded-full">Tüm Planlarda Mevcut</span>
        </h2>
        
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {features.filter(f => f.category === "core").map((feature) => {
            const Icon = feature.icon;
            return (
              <div key={feature.id} className="bg-secondary p-6 rounded-lg">
                <div className="flex items-center gap-3 mb-3">
                  <div className="w-10 h-10 rounded-full flex items-center justify-center bg-primary/20">
                    <Icon className="text-primary" size={20} />
                  </div>
                  <h3 className="text-lg font-medium">{feature.title}</h3>
                </div>
                <p className="text-gray-300 ml-13">{feature.description}</p>
              </div>
            );
          })}
        </div>
      </div>

      <div className="mb-12">
        <h2 className="text-2xl font-bold mb-6 flex items-center gap-2">
          <span>Premium Özellikler</span>
          <span className="text-sm font-normal px-3 py-1 bg-yellow-500/20 text-yellow-500 rounded-full">Premium Planda Mevcut</span>
        </h2>
        
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {features.filter(f => f.category === "premium").map((feature) => {
            const Icon = feature.icon;
            return (
              <div key={feature.id} className="bg-secondary p-6 rounded-lg border border-yellow-500/20">
                <div className="flex items-center gap-3 mb-3">
                  <div className="w-10 h-10 rounded-full flex items-center justify-center bg-yellow-500/20">
                    <Icon className="text-yellow-500" size={20} />
                  </div>
                  <h3 className="text-lg font-medium">{feature.title}</h3>
                </div>
                <p className="text-gray-300 ml-13">{feature.description}</p>
              </div>
            );
          })}
        </div>
      </div>

      <div className="bg-primary/10 rounded-lg p-6 border border-primary/30">
        <h2 className="text-xl font-bold mb-4">Neden PODCASTYAP?</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-4">
          {[
            "Hızlı ve kolay podcast üretimi",
            "Doğal ve profesyonel ses kalitesi",
            "Çoklu dil desteği",
            "Metin içeriklerden otomatik podcast oluşturma",
            "Düşük maliyet, yüksek kalite",
            "Teknik bilgi gerektirmez"
          ].map((item, index) => (
            <div key={index} className="flex items-start gap-2">
              <Check className="text-primary mt-0.5 flex-shrink-0" size={18} />
              <span className="text-gray-300">{item}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
} 