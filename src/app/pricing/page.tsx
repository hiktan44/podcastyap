'use client'

import { Check, X, CreditCard, Star, Mic, Volume2, Bot, Globe, Users, Zap } from 'lucide-react'
import Link from 'next/link'

export default function PricingPage() {
  const plans = [
    {
      name: "Ücretsiz",
      description: "Platformu denemek için",
      price: "0 TL",
      duration: "Süresiz",
      features: [
        { title: "1 adet 5 dakikalık podcast", available: true },
        { title: "2 AI ses seçeneği", available: true },
        { title: "Temel metin ekleme", available: true },
        { title: "Podcast indirme", available: true },
        { title: "Özelleştirilebilir ses tonu", available: false },
        { title: "Doküman yükleme", available: false },
        { title: "Çoklu dil desteği", available: false },
        { title: "API erişimi", available: false },
        { title: "Email desteği", available: false },
        { title: "Özel ses kişiselleştirme", available: false },
      ],
      buttonText: "Ücretsiz Başla",
      buttonLink: "/create-podcast",
      highlight: false,
      color: "gray"
    },
    {
      name: "Başlangıç",
      description: "Bireysel kullanıcılar için",
      price: "400 TL",
      duration: "aylık",
      features: [
        { title: "Aylık 30 dakikalık podcast", available: true },
        { title: "8 AI ses seçeneği", available: true },
        { title: "Gelişmiş metin ekleme", available: true },
        { title: "Podcast indirme ve paylaşma", available: true },
        { title: "Özelleştirilebilir ses tonu", available: true },
        { title: "Doküman yükleme (PDF, DOCX)", available: true },
        { title: "2 dil desteği", available: true },
        { title: "API erişimi", available: false },
        { title: "Email desteği", available: true },
        { title: "Özel ses kişiselleştirme", available: false },
      ],
      buttonText: "Şimdi Başla",
      buttonLink: "/create-podcast",
      highlight: false,
      color: "blue"
    },
    {
      name: "Profesyonel",
      description: "İçerik üreticiler için",
      price: "800 TL",
      duration: "aylık",
      features: [
        { title: "Aylık 70 dakikalık podcast", available: true },
        { title: "20 AI ses seçeneği", available: true },
        { title: "Gelişmiş metin ekleme ve düzenleme", available: true },
        { title: "Tüm podcast araçları", available: true },
        { title: "Tam ses tonu kontrolü", available: true },
        { title: "Tüm doküman formatları desteği", available: true },
        { title: "5 dil desteği", available: true },
        { title: "Temel API erişimi", available: true },
        { title: "Öncelikli email desteği", available: true },
        { title: "Temel ses kişiselleştirme", available: true },
      ],
      buttonText: "Profesyonel Başla",
      buttonLink: "/create-podcast",
      highlight: true,
      color: "primary"
    },
    {
      name: "Kurumsal",
      description: "Şirketler ve ekipler için",
      price: "1500 TL",
      duration: "aylık",
      features: [
        { title: "Aylık 150 dakikalık podcast", available: true },
        { title: "Sınırsız AI ses seçeneği", available: true },
        { title: "Premium metin düzenleme", available: true },
        { title: "Özel markalama seçenekleri", available: true },
        { title: "Tam ses stüdyosu kontrolü", available: true },
        { title: "Gelişmiş doküman analizi", available: true },
        { title: "Tüm diller desteği", available: true },
        { title: "Tam API erişimi", available: true },
        { title: "7/24 öncelikli destek", available: true },
        { title: "Özel ses klonlama", available: true },
      ],
      buttonText: "Kurumsal Paket",
      buttonLink: "/create-podcast",
      highlight: false,
      color: "purple"
    }
  ];
  
  const features = [
    { 
      title: "AI Ses Sentezi", 
      description: "Doğal insan sesini taklit eden yapay zeka tabanlı ses sentezi teknolojisi",
      icon: Volume2 
    },
    { 
      title: "Çoklu Dil Desteği", 
      description: "Birden fazla dilde podcast oluşturma ve çeviri özellikleri",
      icon: Globe 
    },
    { 
      title: "Metin Düzenleme", 
      description: "Podcast metinlerinizi kolayca düzenleyebilirsiniz",
      icon: Mic 
    },
    { 
      title: "Doküman Dönüşümü", 
      description: "PDF, Word ve diğer dokümanları hızlıca podcast içeriğine dönüştürme",
      icon: Bot 
    },
    { 
      title: "Ekip Yönetimi", 
      description: "Birden fazla kullanıcı için erişim ve yönetim özellikleri",
      icon: Users 
    },
    { 
      title: "Hızlı Üretim", 
      description: "Dakikalar içinde profesyonel podcast oluşturabilirsiniz",
      icon: Zap 
    }
  ];
  
  return (
    <div className="max-w-6xl mx-auto px-4">
      <div className="text-center mb-12">
        <h1 className="text-3xl md:text-4xl font-bold mb-4">Fiyatlandırma Planları</h1>
        <p className="text-xl text-gray-400 max-w-3xl mx-auto">
          İhtiyacınıza uygun fiyatlandırma planı ile PODCASTYAP teknolojisinden faydalanın
        </p>
      </div>
      
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8 mb-16">
        {plans.map((plan, index) => (
          <div 
            key={index} 
            className={`bg-secondary rounded-xl overflow-hidden border ${
              plan.highlight 
                ? 'border-primary shadow-lg shadow-primary/20' 
                : `border-${plan.color}-500/20`
            } transition-all hover:shadow-xl hover:transform hover:-translate-y-1`}
          >
            <div className={`p-1 ${plan.highlight ? 'bg-primary' : ''}`}></div>
            <div className="p-6">
              <h3 className="text-2xl font-bold mb-1">{plan.name}</h3>
              <p className="text-gray-400 mb-4">{plan.description}</p>
              
              <div className="mb-6">
                <span className="text-4xl font-bold">{plan.price}</span>
                <span className="text-gray-400">/{plan.duration}</span>
              </div>
              
              <ul className="space-y-3 mb-6">
                {plan.features.map((feature, i) => (
                  <li key={i} className="flex items-start gap-2">
                    {feature.available ? (
                      <Check size={18} className="text-green-500 mt-0.5 flex-shrink-0" />
                    ) : (
                      <X size={18} className="text-red-500 mt-0.5 flex-shrink-0" />
                    )}
                    <span className={feature.available ? '' : 'text-gray-500'}>{feature.title}</span>
                  </li>
                ))}
              </ul>
              
              <Link 
                href={plan.buttonLink}
                className={`w-full py-2 text-center rounded-lg block ${
                  plan.highlight 
                    ? 'bg-primary text-primary-foreground hover:bg-primary/90' 
                    : 'border border-gray-700 hover:border-primary hover:text-primary'
                } transition-colors`}
              >
                {plan.buttonText}
              </Link>
            </div>
          </div>
        ))}
      </div>
      
      <div className="bg-secondary rounded-xl p-8 mb-16">
        <h2 className="text-2xl font-bold mb-8 text-center">Premium Özellikler</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
          {features.map((feature, index) => {
            const Icon = feature.icon;
            return (
              <div key={index} className="flex gap-4">
                <div className="w-12 h-12 rounded-full bg-primary/20 flex items-center justify-center flex-shrink-0">
                  <Icon className="text-primary" size={24} />
                </div>
                <div>
                  <h3 className="text-lg font-medium mb-1">{feature.title}</h3>
                  <p className="text-gray-400">{feature.description}</p>
                </div>
              </div>
            );
          })}
        </div>
      </div>
      
      <div className="bg-primary/10 rounded-xl p-8 border border-primary/30 text-center mb-16">
        <div className="max-w-3xl mx-auto">
          <h2 className="text-2xl font-bold mb-4">Özel İhtiyaçlarınız mı Var?</h2>
          <p className="text-gray-300 mb-6">
            Büyük ekipler, eğitim kurumları veya özel entegrasyon ihtiyaçları için 
            özelleştirilmiş çözümler sunuyoruz. İhtiyaçlarınızı bize iletin, 
            size özel bir teklif hazırlayalım.
          </p>
          <button className="bg-primary text-primary-foreground py-3 px-8 rounded-lg hover:bg-primary/90 transition-colors inline-flex items-center gap-2">
            <CreditCard size={18} />
            <span>Özel Teklif Alın</span>
          </button>
        </div>
      </div>
      
      <div className="max-w-3xl mx-auto mb-16">
        <h2 className="text-2xl font-bold mb-8 text-center">Sıkça Sorulan Sorular</h2>
        <div className="space-y-6">
          {[
            {
              question: "Ücretsiz plan her zaman ücretsiz kalacak mı?",
              answer: "Evet, ücretsiz plan her zaman ücretsiz kalacaktır. Ancak, sunulan özelliklerde zaman içinde değişiklikler olabilir."
            },
            {
              question: "Abonelik ücretim otomatik olarak yenilenir mi?",
              answer: "Evet, tüm ücretli planlar otomatik olarak yenilenir. İstediğiniz zaman aboneliğinizi iptal edebilirsiniz."
            },
            {
              question: "Kullanılmayan dakikalar bir sonraki aya devredilir mi?",
              answer: "Hayır, her ay için belirtilen podcast dakikaları kullanılmadığında sıfırlanır ve bir sonraki aya devredilmez."
            },
            {
              question: "Ödememi nasıl yapabilirim?",
              answer: "Kredi kartı, banka kartı ve diğer yaygın ödeme yöntemleriyle ödeme yapabilirsiniz. Şu anda kripto para ile ödeme kabul etmiyoruz."
            },
            {
              question: "İstediğim zaman planlar arasında geçiş yapabilir miyim?",
              answer: "Evet, istediğiniz zaman planınızı yükseltebilir veya düşürebilirsiniz. Plan değişiklikleri bir sonraki fatura döneminde geçerli olur."
            }
          ].map((faq, index) => (
            <div key={index} className="bg-secondary p-6 rounded-lg">
              <h3 className="text-lg font-medium mb-2">{faq.question}</h3>
              <p className="text-gray-400">{faq.answer}</p>
            </div>
          ))}
        </div>
      </div>
      
      <div className="text-center">
        <Link href="/create-podcast" className="bg-primary text-primary-foreground py-3 px-8 rounded-lg hover:bg-primary/90 transition-colors inline-flex items-center gap-2">
          <Star size={18} />
          <span>Hemen Podcast Oluşturmaya Başlayın</span>
        </Link>
      </div>
    </div>
  )
} 