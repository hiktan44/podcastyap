'use client'

import { Clock, Filter, Mic, MoreVertical, Play, Plus, Upload, Globe, FileText } from 'lucide-react'
import { useState } from 'react'
import { FileUpload } from '@/components/FileUpload'
import { AudioPlayer } from '@/components/AudioPlayer'
import { generatePodcastFromFiles, generatePodcastFromUrl } from '@/services/api'
import { normalizeWebUrl, WEB_URL_ERROR } from '@/lib/web-url'

export default function PodcastsPage() {
  const [filterStatus, setFilterStatus] = useState<'all' | 'published' | 'draft'>('all')
  const [webUrl, setWebUrl] = useState('');
  const [urlError, setUrlError] = useState<string | null>(null);
  const [processing, setProcessing] = useState(false);
  const [extractedText, setExtractedText] = useState<string>("");
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [selectedTab, setSelectedTab] = useState<'files' | 'url' | 'text'>('files');
  const [selectedDuration, setSelectedDuration] = useState(5);

  const podcastsData = [
    {
      id: 1,
      title: 'Yapay Zeka Gelişmeleri',
      description: 'Yapay zeka dünyasındaki son gelişmeler ve trendler hakkında konuşuyoruz.',
      duration: '32:15',
      thumbnail: '/podcast1.png',
      date: '12 Mart 2023',
      status: 'published',
      language: 'Türkçe',
      listens: 2459
    },
    {
      id: 2,
      title: 'Web Geliştirme İpuçları',
      description: 'Modern web geliştirme araçları ve işinizi kolaylaştıracak ipuçları.',
      duration: '45:22',
      thumbnail: '/podcast2.png',
      date: '5 Mart 2023',
      status: 'published',
      language: 'Türkçe',
      listens: 1836
    },
    {
      id: 3,
      title: 'Tasarım Prensipleri',
      description: 'UX/UI tasarımını geliştirmek için temel prensipleri ele alıyoruz.',
      duration: '28:05',
      thumbnail: '/podcast3.png',
      date: '28 Şubat 2023',
      status: 'published',
      language: 'Türkçe',
      listens: 1254
    },
    {
      id: 4,
      title: 'Mobil Uygulama Trendleri',
      description: 'Mobil uygulama trendleri ve geliştirme ipuçları.',
      duration: '35:45',
      thumbnail: '/podcast4.png',
      date: '20 Şubat 2023',
      status: 'published',
      language: 'Türkçe',
      listens: 952
    },
    {
      id: 5,
      title: 'Podcast Oluşturma Temelleri',
      description: 'Podcast oluşturma ve yayınlama hakkında temel bilgiler.',
      duration: '',
      thumbnail: '/podcast5.png',
      date: '15 Mart 2023',
      status: 'draft',
      language: 'Türkçe',
      listens: 0
    }
  ]

  const filteredPodcasts = filterStatus === 'all' 
    ? podcastsData 
    : podcastsData.filter(podcast => podcast.status === filterStatus)

  const handleFileUpload = async (files: FileList) => {
    try {
      setProcessing(true);
      const dialog = await generatePodcastFromFiles(files, selectedDuration);
      setExtractedText(dialog);
      alert("Podcast metni başarıyla oluşturuldu!");
    } catch (error) {
      console.error("Dosya yükleme hatası:", error);
      alert("Dosya işleme hatası: " + (error instanceof Error ? error.message : "Bilinmeyen hata"));
    } finally {
      setProcessing(false);
    }
  };

  // "postaist.com" ya da "www.postaist.com" da kabul edilir; şema yoksa https:// eklenir.
  const validateUrl = (value: string): string | null => {
    const normalized = normalizeWebUrl(value);
    setUrlError(normalized ? null : WEB_URL_ERROR);
    return normalized;
  };

  const handleUrlSubmit = async () => {
    if (!webUrl.trim()) {
      setUrlError("URL boş olamaz");
      return;
    }

    const processedUrl = validateUrl(webUrl);
    if (!processedUrl) {
      return;
    }

    try {
      setProcessing(true);
      const dialog = await generatePodcastFromUrl(processedUrl);
      setExtractedText(dialog);
      setWebUrl("");
      alert("Web sayfası metni başarıyla oluşturuldu!");
    } catch (error) {
      console.error("URL işleme hatası:", error);
      alert("URL işleme hatası: " + (error instanceof Error ? error.message : "Bilinmeyen hata"));
    } finally {
      setProcessing(false);
    }
  };

  const createPodcast = async () => {
    if (!extractedText) {
      alert("Önce bir podcast metni oluşturmalısınız.");
      return;
    }

    try {
      setProcessing(true);
      // Normalde gerçek bir API kullanırken ses sentezi için API'ı kullanacağız,
      // Şimdilik demo olarak audioUrl'yi direkt ayarlıyoruz
      // const audioUrl = await generatePodcast(extractedText, "male-voice-id", "female-voice-id", [], selectedDuration, { speed: 1, pitch: 0, emphasis: 1 });
      
      setTimeout(() => {
        setAudioUrl("/demo-audio.mp3"); // Demo için
        setProcessing(false);
        alert("Podcast başarıyla oluşturuldu!");
      }, 2000);
    } catch (error) {
      console.error("Podcast oluşturma hatası:", error);
      alert("Podcast oluşturma hatası: " + (error instanceof Error ? error.message : "Bilinmeyen hata"));
      setProcessing(false);
    }
  };

  const renderTabContent = () => {
    switch (selectedTab) {
      case 'files':
        return (
          <div className="mt-6">
            <h3 className="text-xl font-medium mb-4 flex items-center gap-2">
              <Upload size={20} className="text-primary" />
              Dosyalardan Oluştur
            </h3>
            <FileUpload onUpload={handleFileUpload} />
          </div>
        );
      case 'url':
        return (
          <div className="mt-6">
            <h3 className="text-xl font-medium mb-4 flex items-center gap-2">
              <Globe size={20} className="text-primary" />
              Web Sayfasından Oluştur
            </h3>
            <div className="space-y-4">
              <p className="text-sm text-gray-400">Web sayfasının adresini girin</p>
              <div className="flex gap-2">
                <input
                  type="text"
                  inputMode="url"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  aria-label="Web sayfası adresi"
                  value={webUrl}
                  onChange={(e) => {
                    setWebUrl(e.target.value);
                    if (urlError) validateUrl(e.target.value);
                  }}
                  placeholder="postaist.com"
                  className={`flex-1 px-4 py-2 rounded-lg bg-gray-800 border ${urlError ? 'border-red-500' : 'border-gray-700'} focus:outline-none focus:border-primary`}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleUrlSubmit();
                  }}
                />
                <button
                  onClick={handleUrlSubmit}
                  disabled={processing || !webUrl.trim()}
                  className="primary-btn"
                >
                  {processing ? 'İşleniyor...' : 'Dönüştür'}
                </button>
              </div>
              {urlError && <p className="text-sm text-red-500">{urlError}</p>}
            </div>
          </div>
        );
      case 'text':
        return (
          <div className="mt-6">
            <h3 className="text-xl font-medium mb-4 flex items-center gap-2">
              <FileText size={20} className="text-primary" />
              Metin Girin
            </h3>
            <div className="space-y-4">
              <p className="text-sm text-gray-400">Podcast metnini buraya yazın veya yapıştırın</p>
              <textarea
                value={extractedText}
                onChange={(e) => setExtractedText(e.target.value)}
                className="w-full h-64 px-4 py-2 rounded-lg bg-gray-800 border border-gray-700 focus:outline-none focus:border-primary resize-none"
                placeholder="Podcast metni..."
              />
            </div>
          </div>
        );
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex justify-between items-center">
        <h1 className="text-3xl font-bold">Podcastler</h1>
        <button
          onClick={() => window.scrollTo({ top: document.body.scrollHeight, behavior: 'smooth' })}
          className="primary-btn flex items-center gap-2"
        >
          <Plus size={16} />
          <span>Yeni Podcast</span>
        </button>
      </div>

      {/* Filters */}
      <div className="flex justify-between items-center">
        <div className="flex gap-4">
          <button 
            className={`px-4 py-2 rounded-lg transition-colors ${filterStatus === 'all' ? 'bg-primary text-primary-foreground' : 'text-gray-400 hover:text-white'}`}
            onClick={() => setFilterStatus('all')}
          >
            Tümü
          </button>
          <button 
            className={`px-4 py-2 rounded-lg transition-colors ${filterStatus === 'published' ? 'bg-primary text-primary-foreground' : 'text-gray-400 hover:text-white'}`}
            onClick={() => setFilterStatus('published')}
          >
            Yayınlandı
          </button>
          <button 
            className={`px-4 py-2 rounded-lg transition-colors ${filterStatus === 'draft' ? 'bg-primary text-primary-foreground' : 'text-gray-400 hover:text-white'}`}
            onClick={() => setFilterStatus('draft')}
          >
            Taslak
          </button>
        </div>
        <button className="border border-gray-700 hover:border-primary text-white py-2 px-4 rounded-lg flex items-center gap-2">
          <Filter size={16} />
          <span>Filtrele</span>
        </button>
      </div>

      {/* Podcasts List */}
      <div className="space-y-4">
        <div className="grid grid-cols-12 text-gray-400 text-sm py-2 px-4 border-b border-gray-700">
          <div className="col-span-6">Podcast</div>
          <div className="col-span-1 text-center">Süre</div>
          <div className="col-span-1 text-center">Dil</div>
          <div className="col-span-2 text-center">Tarih</div>
          <div className="col-span-1 text-center">Dinlenme</div>
          <div className="col-span-1 text-center"></div>
        </div>

        {filteredPodcasts.map(podcast => (
          <div key={podcast.id} className="grid grid-cols-12 py-4 px-4 bg-secondary rounded-lg items-center hover:bg-opacity-80 transition-colors">
            <div className="col-span-6 flex items-center gap-3">
              <div className="w-12 h-12 rounded-lg bg-dark flex items-center justify-center relative overflow-hidden">
                {podcast.status === 'published' ? (
                  <Play size={20} className="text-primary absolute" />
                ) : (
                  <Mic size={20} className="text-gray-400 absolute" />
                )}
              </div>
              <div>
                <h4 className="font-medium">{podcast.title}</h4>
                <p className="text-sm text-gray-400 truncate max-w-md">{podcast.description}</p>
              </div>
            </div>
            <div className="col-span-1 text-center flex justify-center">
              {podcast.duration ? (
                <span className="text-sm text-gray-300">{podcast.duration}</span>
              ) : (
                <span className="text-xs text-gray-500 flex items-center gap-1">
                  <Clock size={12} />
                  Taslak
                </span>
              )}
            </div>
            <div className="col-span-1 text-center text-sm text-gray-300">{podcast.language}</div>
            <div className="col-span-2 text-center text-sm text-gray-300">{podcast.date}</div>
            <div className="col-span-1 text-center text-sm text-gray-300">
              {podcast.status === 'published' ? podcast.listens.toLocaleString() : '-'}
            </div>
            <div className="col-span-1 flex justify-center">
              <button className="p-2 text-gray-400 hover:text-white rounded-full hover:bg-gray-700">
                <MoreVertical size={16} />
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* Create New Podcast Section */}
      <div id="create-podcast" className="bg-secondary rounded-lg p-6 mt-12">
        <h2 className="text-2xl font-bold mb-6">Yeni Podcast Oluştur</h2>

        {/* Duration Selector */}
        <div className="mb-6">
          <h3 className="text-lg font-medium mb-3">Podcast Süresi</h3>
          <div className="flex items-center gap-2">
            <select
              value={selectedDuration}
              onChange={(e) => setSelectedDuration(parseInt(e.target.value))}
              className="bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 focus:outline-none focus:border-primary"
            >
              <option value={5}>5 dakika</option>
              <option value={10}>10 dakika</option>
              <option value={15}>15 dakika</option>
              <option value={20}>20 dakika</option>
              <option value={30}>30 dakika</option>
            </select>
          </div>
        </div>

        {/* Tabs for Content Source */}
        <div className="border-b border-gray-700 mb-6">
          <div className="flex -mb-px">
            <button
              onClick={() => setSelectedTab('files')}
              className={`mr-2 py-2 px-4 ${selectedTab === 'files' ? 'border-b-2 border-primary text-primary' : 'text-gray-400 hover:text-white'}`}
            >
              Dosyalar
            </button>
            <button
              onClick={() => setSelectedTab('url')}
              className={`mr-2 py-2 px-4 ${selectedTab === 'url' ? 'border-b-2 border-primary text-primary' : 'text-gray-400 hover:text-white'}`}
            >
              Web Sayfası
            </button>
            <button
              onClick={() => setSelectedTab('text')}
              className={`py-2 px-4 ${selectedTab === 'text' ? 'border-b-2 border-primary text-primary' : 'text-gray-400 hover:text-white'}`}
            >
              Manuel Metin
            </button>
          </div>
        </div>

        {/* Tab Content */}
        {renderTabContent()}

        {/* Podcast Script Preview */}
        {extractedText && (
          <div className="mt-8">
            <h3 className="text-xl font-medium mb-4">Podcast Metni</h3>
            <div className="bg-gray-800 p-4 rounded-lg overflow-y-auto max-h-60">
              <p className="whitespace-pre-wrap text-gray-300">{extractedText}</p>
            </div>
            <div className="mt-4 flex justify-end">
              <button
                onClick={createPodcast}
                disabled={processing}
                className="primary-btn"
              >
                {processing ? 'İşleniyor...' : 'Podcast Oluştur'}
              </button>
            </div>
          </div>
        )}

        {/* Audio Preview */}
        {audioUrl && (
          <div className="mt-8">
            <h3 className="text-xl font-medium mb-4">Podcast Önizleme</h3>
            <AudioPlayer src={audioUrl} title="Podcast Önizleme" />
            <div className="mt-4 flex justify-end">
              <a
                href={audioUrl}
                download="podcast.mp3"
                className="primary-btn"
              >
                Podcast İndir
              </a>
            </div>
          </div>
        )}
      </div>
    </div>
  )
} 