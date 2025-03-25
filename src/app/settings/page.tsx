'use client'

import { useState } from 'react'
import { 
  Settings, 
  User, 
  Key, 
  Volume2, 
  Bell, 
  Globe, 
  CreditCard,
  Moon,
  Save,
  Eye,
  EyeOff,
  Trash
} from 'lucide-react'

export default function SettingsPage() {
  const [activeTab, setActiveTab] = useState('profile')
  const [showApiKeys, setShowApiKeys] = useState({
    openai: false,
    gemini: false,
    elevenlabs: false
  })

  const tabs = [
    { id: 'profile', label: 'Profil', icon: User },
    { id: 'api', label: 'API Anahtarları', icon: Key },
    { id: 'audio', label: 'Ses Ayarları', icon: Volume2 },
    { id: 'theme', label: 'Tema', icon: Moon },
    { id: 'notifications', label: 'Bildirimler', icon: Bell },
    { id: 'language', label: 'Dil', icon: Globe },
    { id: 'subscription', label: 'Abonelik', icon: CreditCard },
  ]

  const toggleApiKeyVisibility = (key: string) => {
    setShowApiKeys(prev => ({
      ...prev,
      [key]: !prev[key as keyof typeof prev]
    }))
  }

  const renderTabContent = () => {
    switch (activeTab) {
      case 'profile':
        return (
          <div className="space-y-6">
            <h2 className="text-xl font-bold">Profil Ayarları</h2>
            
            <div className="space-y-4">
              <div>
                <label className="block text-gray-400 mb-1">Ad Soyad</label>
                <input 
                  type="text" 
                  className="w-full px-4 py-2 bg-dark border border-gray-700 rounded-lg focus:outline-none focus:border-primary"
                  placeholder="Adınız Soyadınız"
                  defaultValue="Hikmet Tanrıverdi"
                />
              </div>
              
              <div>
                <label className="block text-gray-400 mb-1">E-posta</label>
                <input 
                  type="email" 
                  className="w-full px-4 py-2 bg-dark border border-gray-700 rounded-lg focus:outline-none focus:border-primary"
                  placeholder="ornek@email.com"
                  defaultValue="hikmet@example.com"
                />
              </div>
              
              <div>
                <label className="block text-gray-400 mb-1">Şifre</label>
                <input 
                  type="password" 
                  className="w-full px-4 py-2 bg-dark border border-gray-700 rounded-lg focus:outline-none focus:border-primary"
                  placeholder="••••••••"
                  defaultValue="password123"
                />
              </div>
              
              <div>
                <label className="block text-gray-400 mb-1">Profil Fotoğrafı</label>
                <div className="flex items-center gap-4">
                  <div className="w-16 h-16 bg-gray-700 rounded-full flex items-center justify-center overflow-hidden">
                    <User className="w-8 h-8 text-gray-400" />
                  </div>
                  <button className="px-4 py-2 bg-dark border border-gray-700 rounded-lg hover:border-primary transition-colors">
                    Fotoğraf Değiştir
                  </button>
                </div>
              </div>
            </div>
          </div>
        )
      
      case 'api':
        return (
          <div className="space-y-6">
            <h2 className="text-xl font-bold">API Anahtarları</h2>
            <p className="text-gray-400 mb-4">
              AI hizmetlerini kullanmak için API anahtarlarınızı buraya ekleyin. 
              Bu anahtarlar güvenli bir şekilde saklanacaktır.
            </p>
            
            <div className="space-y-4">
              <div className="p-4 bg-dark rounded-lg border border-gray-700">
                <div className="flex items-center justify-between mb-2">
                  <h3 className="font-medium">OpenAI API Anahtarı</h3>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => toggleApiKeyVisibility('openai')}
                      className="p-1 text-gray-400 hover:text-primary"
                    >
                      {showApiKeys.openai ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                    <button className="p-1 text-red-500 hover:text-red-400">
                      <Trash size={16} />
                    </button>
                  </div>
                </div>
                <input 
                  type={showApiKeys.openai ? "text" : "password"}
                  className="w-full px-4 py-2 bg-gray-800 border border-gray-700 rounded-lg focus:outline-none focus:border-primary"
                  placeholder="sk-xxx..."
                  defaultValue="sk-Mywb7u6L8hyngMrXAE2rt..."
                />
                <p className="text-xs text-gray-500 mt-1">
                  <a href="https://platform.openai.com/api-keys" target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">
                    OpenAI API anahtarınızı oluşturmak için tıklayın
                  </a>
                </p>
              </div>
              
              <div className="p-4 bg-dark rounded-lg border border-gray-700">
                <div className="flex items-center justify-between mb-2">
                  <h3 className="font-medium">Google Gemini API Anahtarı</h3>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => toggleApiKeyVisibility('gemini')}
                      className="p-1 text-gray-400 hover:text-primary"
                    >
                      {showApiKeys.gemini ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                    <button className="p-1 text-red-500 hover:text-red-400">
                      <Trash size={16} />
                    </button>
                  </div>
                </div>
                <input 
                  type={showApiKeys.gemini ? "text" : "password"}
                  className="w-full px-4 py-2 bg-gray-800 border border-gray-700 rounded-lg focus:outline-none focus:border-primary"
                  placeholder="AIzaSy..."
                  defaultValue="AIzaSyBnH1hXSN0n3rfRFl..."
                />
                <p className="text-xs text-gray-500 mt-1">
                  <a href="https://ai.google.dev/tutorials/setup" target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">
                    Google Gemini API anahtarınızı oluşturmak için tıklayın
                  </a>
                </p>
              </div>
              
              <div className="p-4 bg-dark rounded-lg border border-gray-700">
                <div className="flex items-center justify-between mb-2">
                  <h3 className="font-medium">ElevenLabs API Anahtarı</h3>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => toggleApiKeyVisibility('elevenlabs')}
                      className="p-1 text-gray-400 hover:text-primary"
                    >
                      {showApiKeys.elevenlabs ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                    <button className="p-1 text-red-500 hover:text-red-400">
                      <Trash size={16} />
                    </button>
                  </div>
                </div>
                <input 
                  type={showApiKeys.elevenlabs ? "text" : "password"}
                  className="w-full px-4 py-2 bg-gray-800 border border-gray-700 rounded-lg focus:outline-none focus:border-primary"
                  placeholder="sk-xxx..."
                  defaultValue="sk-ca99ab0818105e01fb8892e..."
                />
                <p className="text-xs text-gray-500 mt-1">
                  <a href="https://elevenlabs.io/app/account" target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">
                    ElevenLabs API anahtarınızı oluşturmak için tıklayın
                  </a>
                </p>
              </div>
            </div>
          </div>
        )
      
      case 'audio':
        return (
          <div className="space-y-6">
            <h2 className="text-xl font-bold">Ses Ayarları</h2>
            
            <div className="space-y-4">
              <div>
                <label className="block text-gray-400 mb-1">Varsayılan Ses Hızı</label>
                <div className="flex items-center gap-4">
                  <input 
                    type="range" 
                    min="0.5" 
                    max="2" 
                    step="0.1"
                    defaultValue="1"
                    className="flex-1 accent-primary"
                  />
                  <span className="w-12 text-center">1.0x</span>
                </div>
              </div>
              
              <div>
                <label className="block text-gray-400 mb-1">Varsayılan Ses Tonu</label>
                <div className="flex items-center gap-4">
                  <input 
                    type="range" 
                    min="-10" 
                    max="10" 
                    step="1"
                    defaultValue="0"
                    className="flex-1 accent-primary"
                  />
                  <span className="w-12 text-center">0</span>
                </div>
              </div>
              
              <div>
                <label className="block text-gray-400 mb-1">Varsayılan Ses Vurgusu</label>
                <div className="flex items-center gap-4">
                  <input 
                    type="range" 
                    min="0.5" 
                    max="1" 
                    step="0.1"
                    defaultValue="1"
                    className="flex-1 accent-primary"
                  />
                  <span className="w-12 text-center">1.0</span>
                </div>
              </div>
              
              <div>
                <label className="block text-gray-400 mb-1">Varsayılan Erkek Sesi</label>
                <select className="w-full px-4 py-2 bg-dark border border-gray-700 rounded-lg focus:outline-none focus:border-primary">
                  <option value="male-voice-1">Ahmet</option>
                  <option value="male-voice-2">Mehmet</option>
                  <option value="male-voice-3">Ali</option>
                </select>
              </div>
              
              <div>
                <label className="block text-gray-400 mb-1">Varsayılan Kadın Sesi</label>
                <select className="w-full px-4 py-2 bg-dark border border-gray-700 rounded-lg focus:outline-none focus:border-primary">
                  <option value="female-voice-1">Ayşe</option>
                  <option value="female-voice-2">Fatma</option>
                  <option value="female-voice-3">Zeynep</option>
                </select>
              </div>
            </div>
          </div>
        )
      
      case 'theme':
        return (
          <div className="space-y-6">
            <h2 className="text-xl font-bold">Tema Ayarları</h2>
            
            <div className="space-y-4">
              <div>
                <label className="block text-gray-400 mb-3">Tema Seçin</label>
                <div className="grid grid-cols-3 gap-4">
                  <div className="border-2 border-primary rounded-lg p-2 cursor-pointer">
                    <div className="bg-dark h-20 rounded-md mb-2"></div>
                    <p className="text-center text-sm">Koyu Tema</p>
                  </div>
                  <div className="border-2 border-gray-700 rounded-lg p-2 cursor-pointer">
                    <div className="bg-gray-200 h-20 rounded-md mb-2"></div>
                    <p className="text-center text-sm">Açık Tema</p>
                  </div>
                  <div className="border-2 border-gray-700 rounded-lg p-2 cursor-pointer">
                    <div className="bg-gradient-to-r from-blue-900 to-purple-900 h-20 rounded-md mb-2"></div>
                    <p className="text-center text-sm">Gece Mavisi</p>
                  </div>
                </div>
              </div>
              
              <div>
                <label className="block text-gray-400 mb-1">Accent Rengi</label>
                <div className="flex gap-3 flex-wrap">
                  {['#8B5CF6', '#EC4899', '#3B82F6', '#10B981', '#F59E0B', '#EF4444'].map((color) => (
                    <div 
                      key={color}
                      className="w-8 h-8 rounded-full cursor-pointer border-2 border-transparent hover:border-white"
                      style={{ backgroundColor: color }}
                    ></div>
                  ))}
                </div>
              </div>
              
              <div>
                <label className="block text-gray-400 mb-1">Font Boyutu</label>
                <select 
                  className="w-full px-4 py-2 bg-dark border border-gray-700 rounded-lg focus:outline-none focus:border-primary"
                  defaultValue="md"
                >
                  <option value="sm">Küçük</option>
                  <option value="md">Normal</option>
                  <option value="lg">Büyük</option>
                  <option value="xl">Çok Büyük</option>
                </select>
              </div>
            </div>
          </div>
        )
      
      case 'notifications':
        return (
          <div className="space-y-6">
            <h2 className="text-xl font-bold">Bildirim Ayarları</h2>
            
            <div className="space-y-4">
              <div className="flex items-center justify-between p-3 bg-dark rounded-lg">
                <div>
                  <h3 className="font-medium">E-posta Bildirimleri</h3>
                  <p className="text-sm text-gray-400">Podcast oluşturulduğunda e-posta al</p>
                </div>
                <label className="relative inline-flex items-center cursor-pointer">
                  <input type="checkbox" className="sr-only peer" defaultChecked />
                  <div className="w-11 h-6 bg-gray-700 rounded-full peer peer-checked:bg-primary peer-checked:after:translate-x-full after:content-[''] after:absolute after:top-0.5 after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all"></div>
                </label>
              </div>
              
              <div className="flex items-center justify-between p-3 bg-dark rounded-lg">
                <div>
                  <h3 className="font-medium">Tarayıcı Bildirimleri</h3>
                  <p className="text-sm text-gray-400">Tarayıcı bildirimleri al</p>
                </div>
                <label className="relative inline-flex items-center cursor-pointer">
                  <input type="checkbox" className="sr-only peer" defaultChecked />
                  <div className="w-11 h-6 bg-gray-700 rounded-full peer peer-checked:bg-primary peer-checked:after:translate-x-full after:content-[''] after:absolute after:top-0.5 after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all"></div>
                </label>
              </div>
              
              <div className="flex items-center justify-between p-3 bg-dark rounded-lg">
                <div>
                  <h3 className="font-medium">Pazarlama E-postaları</h3>
                  <p className="text-sm text-gray-400">Yeni özellikler ve promosyonlar hakkında bilgi al</p>
                </div>
                <label className="relative inline-flex items-center cursor-pointer">
                  <input type="checkbox" className="sr-only peer" />
                  <div className="w-11 h-6 bg-gray-700 rounded-full peer peer-checked:bg-primary peer-checked:after:translate-x-full after:content-[''] after:absolute after:top-0.5 after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all"></div>
                </label>
              </div>
            </div>
          </div>
        )
      
      case 'language':
        return (
          <div className="space-y-6">
            <h2 className="text-xl font-bold">Dil Ayarları</h2>
            
            <div className="space-y-4">
              <div>
                <label className="block text-gray-400 mb-1">Arayüz Dili</label>
                <select 
                  className="w-full px-4 py-2 bg-dark border border-gray-700 rounded-lg focus:outline-none focus:border-primary"
                  defaultValue="tr"
                >
                  <option value="tr">Türkçe</option>
                  <option value="en">English</option>
                  <option value="de">Deutsch</option>
                  <option value="fr">Français</option>
                  <option value="es">Español</option>
                </select>
              </div>
              
              <div>
                <label className="block text-gray-400 mb-1">Varsayılan Podcast Dili</label>
                <select 
                  className="w-full px-4 py-2 bg-dark border border-gray-700 rounded-lg focus:outline-none focus:border-primary"
                  defaultValue="tr"
                >
                  <option value="tr">Türkçe</option>
                  <option value="en">English</option>
                  <option value="de">Deutsch</option>
                  <option value="fr">Français</option>
                  <option value="es">Español</option>
                </select>
                <p className="text-xs text-gray-500 mt-1">
                  Bu, yeni podcast oluştururken varsayılan olarak seçilecek dildir.
                </p>
              </div>
            </div>
          </div>
        )
      
      case 'subscription':
        return (
          <div className="space-y-6">
            <h2 className="text-xl font-bold">Abonelik Yönetimi</h2>
            
            <div className="bg-primary/10 border border-primary/30 rounded-lg p-6 mb-6">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h3 className="text-lg font-bold">Mevcut Plan: <span className="text-primary">Profesyonel</span></h3>
                  <p className="text-gray-400">Yenileme Tarihi: 15 Mayıs 2024</p>
                </div>
                <span className="px-3 py-1 bg-primary/20 text-primary rounded-full text-sm">Aktif</span>
              </div>
              
              <div className="border-t border-gray-700 pt-4 grid grid-cols-2 gap-6">
                <div>
                  <h4 className="font-medium mb-1">Kalan Dakika</h4>
                  <div className="flex items-center gap-3">
                    <div className="relative w-full h-2 bg-gray-700 rounded-full overflow-hidden">
                      <div className="absolute top-0 left-0 h-full bg-primary" style={{ width: '40%' }}></div>
                    </div>
                    <span className="text-sm whitespace-nowrap">28/70 dk</span>
                  </div>
                </div>
                
                <div>
                  <h4 className="font-medium mb-1">Kullanılan Sesler</h4>
                  <div className="flex items-center gap-3">
                    <div className="relative w-full h-2 bg-gray-700 rounded-full overflow-hidden">
                      <div className="absolute top-0 left-0 h-full bg-primary" style={{ width: '25%' }}></div>
                    </div>
                    <span className="text-sm whitespace-nowrap">5/20 ses</span>
                  </div>
                </div>
              </div>
            </div>
            
            <div className="flex gap-4 flex-wrap">
              <button className="px-4 py-2 bg-primary text-white rounded-lg hover:bg-primary/90 transition-colors">
                Plan Yükselt
              </button>
              <button className="px-4 py-2 border border-gray-700 text-gray-300 rounded-lg hover:border-primary hover:text-primary transition-colors">
                Fatura Geçmişi
              </button>
              <button className="px-4 py-2 border border-red-500 text-red-500 rounded-lg hover:bg-red-500/10 transition-colors">
                Aboneliği İptal Et
              </button>
            </div>
          </div>
        )
      
      default:
        return null
    }
  }

  return (
    <div className="max-w-5xl mx-auto">
      <h1 className="text-3xl font-bold mb-8 flex items-center gap-2">
        <Settings className="text-primary" />
        <span>Ayarlar</span>
      </h1>
      
      <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
        <div className="md:col-span-1">
          <div className="bg-secondary rounded-lg overflow-hidden">
            <ul>
              {tabs.map((tab) => {
                const Icon = tab.icon;
                const isActive = activeTab === tab.id;
                return (
                  <li key={tab.id}>
                    <button
                      onClick={() => setActiveTab(tab.id)}
                      className={`w-full flex items-center gap-3 p-3 text-left hover:bg-dark transition-colors ${
                        isActive ? 'bg-dark text-primary border-l-2 border-primary' : 'text-gray-300 border-l-2 border-transparent'
                      }`}
                    >
                      <Icon size={18} />
                      <span>{tab.label}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
        
        <div className="md:col-span-3">
          <div className="bg-secondary rounded-lg p-6">
            {renderTabContent()}
            
            <div className="flex justify-end mt-8 pt-4 border-t border-gray-700">
              <button className="px-4 py-2 bg-primary text-white rounded-lg hover:bg-primary/90 transition-colors flex items-center gap-2">
                <Save size={16} />
                <span>Değişiklikleri Kaydet</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
} 