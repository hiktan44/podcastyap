'use client'

import { useState, useRef, useEffect } from 'react'
import { Button } from '@/components/ui/button'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Textarea } from '@/components/ui/textarea'
import { AlertCircle, CheckCircle, Loader2 } from 'lucide-react'

export default function TestPage() {
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)
  const [testText, setTestText] = useState('Merhaba, bu bir ses test mesajıdır.')
  const [activeTab, setActiveTab] = useState<'api' | 'tts'>('api')
  const [ttsService, setTtsService] = useState<'elevenlabs' | 'openai'>('elevenlabs')
  const [apiStatus, setApiStatus] = useState<any>(null)
  const audioRef = useRef<HTMLAudioElement>(null)

  // API durumunu kontrol et
  const checkApiStatus = async () => {
    try {
      setIsLoading(true)
      setError(null)
      setSuccess(null)

      const response = await fetch('/api/check-tts')
      const data = await response.json()

      setApiStatus(data)
      
      if (data.elevenlabs.success || data.openai.success) {
        setSuccess('En az bir API bağlantısı başarılı')
      } else {
        setError('Hiçbir API bağlantısı başarılı değil')
      }
    } catch (err) {
      setError('API bağlantısı kontrol edilirken hata oluştu: ' + (err instanceof Error ? err.message : String(err)))
    } finally {
      setIsLoading(false)
    }
  }

  // TTS testi yap
  const testTTS = async () => {
    try {
      setIsLoading(true)
      setError(null)
      setSuccess(null)

      if (audioRef.current) {
        audioRef.current.pause()
        audioRef.current.src = ''
      }

      const response = await fetch('/api/test-tts', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          text: testText,
          service: ttsService
        })
      })

      if (!response.ok) {
        const errorData = await response.json()
        throw new Error(errorData.message || `HTTP Hata ${response.status}`)
      }

      // Ses dosyasını al ve oynat
      const audioBlob = await response.blob()
      const audioUrl = URL.createObjectURL(audioBlob)
      
      if (audioRef.current) {
        audioRef.current.src = audioUrl
        audioRef.current.play()
      }
      
      setSuccess(`${ttsService === 'elevenlabs' ? 'ElevenLabs' : 'OpenAI'} TTS başarıyla çalıştı!`)
    } catch (err) {
      setError('TTS testi sırasında hata: ' + (err instanceof Error ? err.message : String(err)))
    } finally {
      setIsLoading(false)
    }
  }

  // Sayfa yüklendiğinde API durumunu kontrol et
  useEffect(() => {
    checkApiStatus()
  }, [])

  return (
    <div className="container py-8">
      <h1 className="text-2xl font-bold mb-6">API ve TTS Test Sayfası</h1>
      
      <Tabs value={activeTab} onValueChange={(val) => setActiveTab(val as 'api' | 'tts')}>
        <TabsList className="mb-4">
          <TabsTrigger value="api">API Durumu</TabsTrigger>
          <TabsTrigger value="tts">TTS Testi</TabsTrigger>
        </TabsList>
        
        <TabsContent value="api" className="space-y-4">
          <div className="bg-secondary p-4 rounded-lg">
            <h2 className="text-lg font-medium mb-2">API Bağlantı Durumu</h2>
            
            <Button 
              onClick={checkApiStatus} 
              disabled={isLoading}
              className="mb-4"
            >
              {isLoading ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Kontrol Ediliyor
                </>
              ) : (
                'API Durumunu Kontrol Et'
              )}
            </Button>
            
            {apiStatus && (
              <div className="space-y-4">
                <div className={`p-4 rounded-lg ${apiStatus.elevenlabs.success ? 'bg-green-500/10 border border-green-500/40' : 'bg-red-500/10 border border-red-500/40'}`}>
                  <div className="flex items-center">
                    {apiStatus.elevenlabs.success ? (
                      <CheckCircle className="h-5 w-5 text-green-500 mr-2" />
                    ) : (
                      <AlertCircle className="h-5 w-5 text-red-500 mr-2" />
                    )}
                    <h3 className="font-medium">ElevenLabs API</h3>
                  </div>
                  <p className="mt-1 text-sm">{apiStatus.elevenlabs.message}</p>
                  {apiStatus.elevenlabs.error && (
                    <p className="mt-1 text-xs text-red-500">{apiStatus.elevenlabs.error}</p>
                  )}
                </div>
                
                <div className={`p-4 rounded-lg ${apiStatus.openai.success ? 'bg-green-500/10 border border-green-500/40' : 'bg-red-500/10 border border-red-500/40'}`}>
                  <div className="flex items-center">
                    {apiStatus.openai.success ? (
                      <CheckCircle className="h-5 w-5 text-green-500 mr-2" />
                    ) : (
                      <AlertCircle className="h-5 w-5 text-red-500 mr-2" />
                    )}
                    <h3 className="font-medium">OpenAI API</h3>
                  </div>
                  <p className="mt-1 text-sm">{apiStatus.openai.message}</p>
                  {apiStatus.openai.error && (
                    <p className="mt-1 text-xs text-red-500">{apiStatus.openai.error}</p>
                  )}
                </div>
              </div>
            )}
          </div>
        </TabsContent>
        
        <TabsContent value="tts" className="space-y-4">
          <div className="bg-secondary p-4 rounded-lg">
            <h2 className="text-lg font-medium mb-2">TTS Test</h2>
            
            <div className="space-y-4">
              <div className="flex space-x-4">
                <Button
                  variant={ttsService === 'elevenlabs' ? 'default' : 'outline'}
                  onClick={() => setTtsService('elevenlabs')}
                >
                  ElevenLabs
                </Button>
                <Button
                  variant={ttsService === 'openai' ? 'default' : 'outline'}
                  onClick={() => setTtsService('openai')}
                >
                  OpenAI
                </Button>
              </div>
              
              <Textarea
                value={testText}
                onChange={(e) => setTestText(e.target.value)}
                placeholder="Test etmek istediğiniz metni girin"
                className="h-24"
              />
              
              <Button 
                onClick={testTTS} 
                disabled={isLoading || !testText.trim()}
              >
                {isLoading ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    İşleniyor
                  </>
                ) : (
                  'TTS Testi Yap'
                )}
              </Button>
              
              {(error || success) && (
                <div className={`p-4 rounded-lg ${error ? 'bg-red-500/10 border border-red-500/40' : 'bg-green-500/10 border border-green-500/40'}`}>
                  <div className="flex items-center">
                    {error ? (
                      <AlertCircle className="h-5 w-5 text-red-500 mr-2" />
                    ) : (
                      <CheckCircle className="h-5 w-5 text-green-500 mr-2" />
                    )}
                    <p>{error || success}</p>
                  </div>
                </div>
              )}
              
              <div className="mt-4">
                <h3 className="font-medium mb-2">TTS Çıktısı:</h3>
                <audio ref={audioRef} controls className="w-full" />
              </div>
            </div>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  )
} 