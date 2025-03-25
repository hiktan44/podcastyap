'use client'

import { Play, Pause, Plus, MoreVertical, Flag, Search } from 'lucide-react'
import { useState, useEffect, useRef } from 'react'
import { getVoices, getVoicePreview } from '@/services/api'

interface Voice {
  id: string;
  name: string;
  gender: string;
  language?: string;
  accent?: string;
  ageRange?: string;
  tags?: string[];
  preview: string | null;
  description: string;
}

export default function AIVoicesPage() {
  const [searchValue, setSearchValue] = useState('')
  const [voices, setVoices] = useState<Voice[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [selectedLanguage, setSelectedLanguage] = useState<string>('')
  const [selectedGender, setSelectedGender] = useState<string>('')
  const [previewingVoice, setPreviewingVoice] = useState<string | null>(null)
  const previewAudioRef = useRef<HTMLAudioElement | null>(null)

  // API'den sesleri yükle
  useEffect(() => {
    const loadVoices = async () => {
      try {
        setLoading(true);
        const voicesData = await getVoices();
        setVoices(voicesData);
      } catch (error) {
        console.error('Sesler yüklenemedi:', error);
        
        // Mock verileri kullan
        const sampleVoices: Voice[] = [
          { id: '1', name: 'Mehmet', gender: 'Erkek', language: 'Türkçe', accent: 'İstanbul', ageRange: '30-40', tags: ['Doğal', 'Derin', 'Resmi'], preview: null, description: 'Doğal erkek sesi' },
          { id: '2', name: 'Ayşe', gender: 'Kadın', language: 'Türkçe', accent: 'İstanbul', ageRange: '25-35', tags: ['Doğal', 'Canlı', 'Arkadaşça'], preview: null, description: 'Doğal kadın sesi' },
          { id: '3', name: 'John', gender: 'Erkek', language: 'İngilizce', accent: 'Amerikan', ageRange: '35-45', tags: ['Profesyonel', 'Derin', 'Net'], preview: null, description: 'Amerikan aksanlı erkek sesi' },
          { id: '4', name: 'Emma', gender: 'Kadın', language: 'İngilizce', accent: 'İngiliz', ageRange: '30-40', tags: ['Profesyonel', 'Yumuşak', 'Net'], preview: null, description: 'İngiliz aksanlı kadın sesi' },
          { id: '5', name: 'Ali', gender: 'Erkek', language: 'Türkçe', accent: 'Ankara', ageRange: '20-30', tags: ['Genç', 'Enerjik', 'Canlı'], preview: null, description: 'Genç erkek sesi' },
          { id: '6', name: 'Zeynep', gender: 'Kadın', language: 'Türkçe', accent: 'İzmir', ageRange: '40-50', tags: ['Olgun', 'Sakin', 'Güvenilir'], preview: null, description: 'Olgun kadın sesi' },
          { id: '7', name: 'Michael', gender: 'Erkek', language: 'İngilizce', accent: 'Avustralya', ageRange: '30-40', tags: ['Rahat', 'Samimi', 'Enerjik'], preview: null, description: 'Avustralya aksanlı erkek sesi' },
          { id: '8', name: 'Sarah', gender: 'Kadın', language: 'İngilizce', accent: 'Kanada', ageRange: '25-35', tags: ['Canlı', 'Genç', 'Arkadaşça'], preview: null, description: 'Kanada aksanlı kadın sesi' },
        ];
        setVoices(sampleVoices);
        
        // Hata mesajını ayarla, ancak görüntüleme
        setError(`API hatası, örnek veriler gösteriliyor: ${error instanceof Error ? error.message : 'Bilinmeyen hata'}`);
      } finally {
        setLoading(false);
      }
    };

    loadVoices();
  }, []);

  // Kişiselleştirilmiş örnek veri (API bağlantısı olmadığında)
  useEffect(() => {
    if (voices.length === 0 && !loading && !error) {
      // Örnek veri
      const sampleVoices: Voice[] = [
        { id: '1', name: 'Mehmet', gender: 'Erkek', language: 'Türkçe', accent: 'İstanbul', ageRange: '30-40', tags: ['Doğal', 'Derin', 'Resmi'], preview: null, description: 'Doğal erkek sesi' },
        { id: '2', name: 'Ayşe', gender: 'Kadın', language: 'Türkçe', accent: 'İstanbul', ageRange: '25-35', tags: ['Doğal', 'Canlı', 'Arkadaşça'], preview: null, description: 'Doğal kadın sesi' },
        { id: '3', name: 'John', gender: 'Erkek', language: 'İngilizce', accent: 'Amerikan', ageRange: '35-45', tags: ['Profesyonel', 'Derin', 'Net'], preview: null, description: 'Amerikan aksanlı erkek sesi' },
        { id: '4', name: 'Emma', gender: 'Kadın', language: 'İngilizce', accent: 'İngiliz', ageRange: '30-40', tags: ['Profesyonel', 'Yumuşak', 'Net'], preview: null, description: 'İngiliz aksanlı kadın sesi' },
        { id: '5', name: 'Ali', gender: 'Erkek', language: 'Türkçe', accent: 'Ankara', ageRange: '20-30', tags: ['Genç', 'Enerjik', 'Canlı'], preview: null, description: 'Genç erkek sesi' },
        { id: '6', name: 'Zeynep', gender: 'Kadın', language: 'Türkçe', accent: 'İzmir', ageRange: '40-50', tags: ['Olgun', 'Sakin', 'Güvenilir'], preview: null, description: 'Olgun kadın sesi' },
        { id: '7', name: 'Michael', gender: 'Erkek', language: 'İngilizce', accent: 'Avustralya', ageRange: '30-40', tags: ['Rahat', 'Samimi', 'Enerjik'], preview: null, description: 'Avustralya aksanlı erkek sesi' },
        { id: '8', name: 'Sarah', gender: 'Kadın', language: 'İngilizce', accent: 'Kanada', ageRange: '25-35', tags: ['Canlı', 'Genç', 'Arkadaşça'], preview: null, description: 'Kanada aksanlı kadın sesi' },
      ];
      setVoices(sampleVoices);
    }
  }, [voices, loading, error]);

  const getFilteredVoices = () => {
    return voices.filter(voice => {
      const matchesSearch = searchValue
        ? voice.name.toLowerCase().includes(searchValue.toLowerCase()) ||
          voice.description.toLowerCase().includes(searchValue.toLowerCase()) ||
          (voice.language && voice.language.toLowerCase().includes(searchValue.toLowerCase()))
        : true;
      
      const matchesLanguage = selectedLanguage 
        ? voice.language === selectedLanguage 
        : true;
      
      const matchesGender = selectedGender 
        ? voice.gender === selectedGender 
        : true;
      
      return matchesSearch && matchesLanguage && matchesGender;
    });
  };

  const filteredVoices = getFilteredVoices();
  const getAvailableLanguages = (): string[] => {
    return Array.from(
      new Set(
        voices
          .filter(voice => voice.language)
          .map(voice => voice.language as string)
      )
    ).filter(Boolean);
  };
  const availableLanguages = getAvailableLanguages();

  const previewVoice = async (voiceId: string) => {
    try {
      if (previewingVoice === voiceId && previewAudioRef.current) {
        previewAudioRef.current.pause();
        previewAudioRef.current.currentTime = 0;
        previewAudioRef.current = null;
        setPreviewingVoice(null);
        return;
      }

      if (previewAudioRef.current) {
        previewAudioRef.current.pause();
        previewAudioRef.current.currentTime = 0;
        previewAudioRef.current = null;
      }

      setPreviewingVoice(voiceId);

      // API'den ses örneğini al
      console.log(`${voiceId} ID'li ses için önizleme yükleniyor...`);
      const audioUrl = await getVoicePreview(voiceId);
      
      // Demo/test URL olup olmadığını kontrol et
      if (audioUrl === '/default-audio.mp3') {
        console.log('Varsayılan ses dosyası kullanılıyor');
        
        // Demo ses dosyası
        const audio = new Audio('/default-audio.mp3');
        
        audio.addEventListener('error', (e) => {
          console.error('Demo ses oynatma hatası:', e);
          setPreviewingVoice(null);
          
          // Ses dosyası bulunamadığında bip sesi oluştur
          playBeepSound();
          alert('API anahtarı geçersiz veya ses dosyası bulunamadı. Lütfen API anahtarınızı kontrol edin.');
        });
        
        audio.addEventListener('ended', () => {
          previewAudioRef.current = null;
          setPreviewingVoice(null);
        });
        
        try {
          previewAudioRef.current = audio;
          await audio.play();
        } catch (playError) {
          console.error('Demo ses oynatma hatası:', playError);
          setPreviewingVoice(null);
          playBeepSound();
        }
        
        return;
      }
      
      // Blob URL ses dosyasını çal
      const audio = new Audio(audioUrl);

      const cleanupAudio = () => {
        if (previewAudioRef.current === audio) {
          previewAudioRef.current = null;
          setPreviewingVoice(null);
        }
      };

      audio.addEventListener('error', (e) => {
        console.error('Ses oynatma hatası:', e);
        cleanupAudio();
        playBeepSound();
        alert('Ses dosyası oynatılamadı.');
      });

      audio.addEventListener('ended', cleanupAudio);

      try {
        previewAudioRef.current = audio;
        await audio.play();
      } catch (playError) {
        console.error('Ses oynatma hatası:', playError);
        cleanupAudio();
        playBeepSound();
        alert('Ses oynatma başlatılamadı. Tarayıcınız otomatik oynatmaya izin vermiyor olabilir.');
      }
    } catch (error) {
      console.error('Ses önizleme hatası:', error);
      setPreviewingVoice(null);
      playBeepSound();
      alert('Ses önizleme başarısız. API anahtarınızı kontrol edin.');
    }
  };
  
  // Bip sesi çalma yardımcı fonksiyonu
  const playBeepSound = () => {
    try {
      const context = new (window.AudioContext || (window as any).webkitAudioContext)();
      const oscillator = context.createOscillator();
      oscillator.type = 'sine';
      oscillator.frequency.setValueAtTime(440, context.currentTime);
      
      const gainNode = context.createGain();
      gainNode.gain.setValueAtTime(0.1, context.currentTime);
      
      oscillator.connect(gainNode);
      gainNode.connect(context.destination);
      
      oscillator.start();
      
      // 1 saniye sonra durdur
      setTimeout(() => {
        oscillator.stop();
      }, 1000);
    } catch (e) {
      console.error('Bip sesi oluşturma hatası:', e);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-primary"></div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-red-500/10 border border-red-500 rounded-lg p-6 text-center">
        <h3 className="text-xl font-bold text-red-500 mb-2">Hata</h3>
        <p className="text-gray-200">{error}</p>
        <button 
          onClick={() => {
            if (typeof window !== 'undefined') {
              window.location.reload();
            }
          }}
          className="mt-4 primary-btn"
        >
          Yeniden Dene
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div className="flex justify-between items-center">
        <h1 className="text-3xl font-bold">AI Sesleri</h1>
        <button className="primary-btn flex items-center gap-2">
          <Plus size={16} />
          <span>Yeni Ses Oluştur</span>
        </button>
      </div>

      {/* Search and Filters */}
      <div className="flex flex-col md:flex-row gap-4">
        <div className="relative flex-1">
          <input
            type="text"
            placeholder="Ses ara (isim, dil, açıklama...)"
            value={searchValue}
            onChange={(e) => setSearchValue(e.target.value)}
            className="w-full px-4 py-2 pl-10 text-gray-300 bg-gray-800/50 border border-gray-700 rounded-lg focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary"
          />
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-gray-500" />
        </div>

        <div className="flex gap-2">
          <select 
            value={selectedLanguage}
            onChange={(e) => setSelectedLanguage(e.target.value)}
            className="px-4 py-2 text-gray-300 bg-gray-800/50 border border-gray-700 rounded-lg focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary"
          >
            <option value="">Tüm Diller</option>
            {availableLanguages.map(language => (
              <option key={language} value={language}>{language}</option>
            ))}
          </select>
          <select
            value={selectedGender}
            onChange={(e) => setSelectedGender(e.target.value)}
            className="px-4 py-2 text-gray-300 bg-gray-800/50 border border-gray-700 rounded-lg focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary"
          >
            <option value="">Tüm Cinsiyetler</option>
            <option value="Erkek">Erkek</option>
            <option value="Kadın">Kadın</option>
          </select>
        </div>
      </div>

      {/* Voices Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {filteredVoices.map(voice => (
          <div key={voice.id} className="bg-secondary rounded-lg overflow-hidden">
            <div className="p-4 border-b border-gray-700 flex justify-between items-center">
              <div>
                <h3 className="font-medium">{voice.name}</h3>
                <div className="flex gap-2 text-sm text-gray-400">
                  <span>{voice.gender}</span>
                  <span>•</span>
                  <span>{voice.language}</span>
                </div>
              </div>
              <button className="p-2 text-gray-400 hover:text-white rounded-full hover:bg-gray-700">
                <MoreVertical size={16} />
              </button>
            </div>
            <div className="p-4 space-y-4">
              <div className="flex items-center gap-2">
                <div className="text-sm text-gray-400">Açıklama:</div>
                <div className="text-sm">{voice.description}</div>
              </div>
              {voice.accent && (
                <div className="flex items-center gap-2">
                  <div className="text-sm text-gray-400">Aksan:</div>
                  <div className="text-sm">{voice.accent}</div>
                </div>
              )}
              {voice.ageRange && (
                <div className="flex items-center gap-2">
                  <div className="text-sm text-gray-400">Yaş Aralığı:</div>
                  <div className="text-sm">{voice.ageRange}</div>
                </div>
              )}
              {voice.tags && (
                <div className="space-y-2">
                  <div className="text-sm text-gray-400">Etiketler:</div>
                  <div className="flex flex-wrap gap-2">
                    {voice.tags.map((tag, index) => (
                      <span key={index} className="px-2 py-1 bg-gray-700 text-gray-300 rounded-full text-xs">
                        {tag}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
            <div className="p-4 bg-dark flex items-center justify-between">
              <button 
                className="flex items-center gap-2 text-sm text-primary"
                onClick={() => previewVoice(voice.id)}
              >
                {previewingVoice === voice.id ? (
                  <>
                    <Pause size={16} />
                    <span>Durdur</span>
                  </>
                ) : (
                  <>
                    <Play size={16} />
                    <span>Dinle</span>
                  </>
                )}
              </button>
              <div className="flex items-center">
                <div className="bg-gray-700 h-1 w-24 rounded-full overflow-hidden">
                  <div className={`h-full bg-primary ${previewingVoice === voice.id ? 'w-3/4' : 'w-0'}`}></div>
                </div>
                <button className="ml-2 text-gray-400 hover:text-white">
                  <Flag size={12} />
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Empty State */}
      {filteredVoices.length === 0 && (
        <div className="bg-secondary rounded-lg p-8 text-center">
          <div className="text-gray-400 mb-4">Arama sonuçlarına uygun ses bulunamadı.</div>
          <button 
            onClick={() => {
              setSearchValue('');
              setSelectedGender('');
              setSelectedLanguage('');
            }}
            className="text-primary hover:underline"
          >
            Filtreleri Temizle
          </button>
        </div>
      )}
    </div>
  )
} 