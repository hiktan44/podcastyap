// Grok API Servisi
import { AIServiceOptions } from '@/types/common';

/**
 * Grok API ile podcast diyaloğu oluşturur
 */
export async function generatePodcastDialog(inputText: string, options: AIServiceOptions = {}): Promise<string> {
  try {
    const apiKey = process.env.NEXT_PUBLIC_GROK_API_KEY;
    const apiUrl = process.env.NEXT_PUBLIC_GROK_API_URL;
    
    if (!apiKey || apiKey === 'BURAYA_GROK_API_ANAHTARINIZI_EKLEYIN') {
      console.warn('Grok API anahtarı bulunamadı veya test anahtarı kullanılıyor');
      throw new Error('Grok API key bulunamadı veya geçersiz');
    }
    
    if (!apiUrl) {
      console.warn('Grok API URL tanımlanmamış');
      throw new Error('Grok API URL bulunamadı');
    }
    
    console.log('Grok API isteği gönderiliyor...');
    console.log('Hedef süre (dakika):', options.targetDuration || 5);
    console.log('Çıktı dili:', options.outputLanguage || 'tr');
    
    // Podcast formatı için prompt
    const prompt = `Aşağıdaki içeriği kullanarak bir podcast diyaloğu oluştur. 
    
İçerik: ${inputText}

Lütfen aşağıdaki talimatlara uyarak oluştur:
1. Yaklaşık ${options.targetDuration || 5} dakikalık bir podcast olacak şekilde tasarla.
2. "Erkek:" ve "Kadın:" ön ekleriyle başlayan konuşma satırları şeklinde yazılmalı.
3. Doğal, sohbet tarzında bir diyalog olmalı.
4. İçeriği didaktik olmayan, sohbet havasında, ilgi çekici bir şekilde sunmalı.
5. Konuşma dilini ${options.outputLanguage === 'en' ? 'İngilizce' : 'Türkçe'} olarak kullan.
6. Her konuşmacı paragraflar halinde konuşmalı, tek cümleler olmamalı.
7. Sadece diyalog içeriğini oluştur, başka açıklama ekleme.`;

    // Grok API için gerekli parametreleri ayarla
    const response = await fetch(`${apiUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`
      },
      body: JSON.stringify({
        model: 'grok-3', 
        messages: [
          {
            role: 'system',
            content: 'Sen bir podcast içeriği oluşturma asistanısın. Verilen içerikten yola çıkarak, bir erkek ve bir kadın sunucu arasında geçen podcast diyaloğu oluşturursun.'
          },
          {
            role: 'user',
            content: prompt
          }
        ],
        temperature: 0.7,
        max_tokens: 4000
      })
    });

    if (!response.ok) {
      const error = await response.json();
      console.error('Grok API hata yanıtı:', error);
      throw new Error(`Grok API hatası: ${response.status} - ${error.error?.message || response.statusText}`);
    }

    const data = await response.json();
    const podcastScript = data.choices[0].message.content.trim();
    
    console.log('Grok podcast diyaloğu başarıyla oluşturuldu');
    return podcastScript;
  } catch (error) {
    console.error('Grok podcast diyaloğu oluşturulurken hata:', error);
    throw error;
  }
} 