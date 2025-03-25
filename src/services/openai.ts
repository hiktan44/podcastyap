interface DialogOptions {
  targetDuration?: number;
  personalities?: string[];
  outputLanguage?: string;
}

/**
 * Metin içeriğinden podcast diyaloğu oluşturur
 */
export async function generatePodcastDialog(
  text: string,
  options: { targetDuration?: number; outputLanguage?: string }
): Promise<string> {
  try {
    const apiKey = process.env.NEXT_PUBLIC_OPENAI_API_KEY;
    
    if (!apiKey) {
      throw new Error('OpenAI API key bulunamadı');
    }
    
    const targetDuration = options.targetDuration || 10;
    const language = options.outputLanguage || 'tr';
    
    const languageInstructions = language === 'tr' 
      ? 'Diyalog Türkçe olmalı' 
      : `Diyalog ${language} dilinde olmalı`;
    
    // Varsayılan metin - boş bir string döndürür
    const fallbackContent = '';
    
    // Önce API anahtarını kontrol et
    if (apiKey.includes('your-openai-api-key-here') || 
        apiKey.includes('sk-proj') || // Sahte API anahtarı formatı
        apiKey.length < 20) {
      console.warn('OpenAI API anahtarı geçersiz, boş içerik döndürülüyor.');
      return fallbackContent;
    }
    
    const prompt = `
Aşağıdaki metni, ${targetDuration} dakika uzunluğunda bir podcast diyaloğuna dönüştür. 
Bir erkek ve bir kadın sunucu arasında geçen diyalog olarak düzenle.

Sunucular:
1. Murat (Erkek): Tecrübeli bir podcast sunucusu. Konuları derinlemesine ele alır, analitik düşünür.
2. Elif (Kadın): Akıcı anlatımı olan, konuları basitleştirmeyi seven bir sunucu.

Kurallar:
1. Her konuşmacının cümlesi yeni bir satırda başlamalı
2. Erkek sunucu için "Erkek:", kadın sunucu için "Kadın:" prefixi kullan
3. TAMAMEN ${targetDuration} DAKİKA UZUNLUĞUNDA bir podcast olacak şekilde hazırla (yaklaşık ${targetDuration * 150} kelime)
4. Diyalog doğal ve akıcı olmalı
5. Teknik terimleri gerektiğinde açıkla
6. Konuyu derinlemesine ele al ama anlaşılır kal
7. ${languageInstructions}
8. Sunucular arasında dengeli bir diyalog olsun
9. Her bölüm başında sunucular kendilerini tanıtsın

İşlenecek metin:
${text}
    `;

    try {
      console.log('OpenAI API isteği hazırlanıyor...');
      
      const apiUrl = process.env.NEXT_PUBLIC_OPENAI_API_URL || 'https://api.openai.com/v1';
      console.log('API URL:', apiUrl);
      console.log('API Key (ilk 5 karakter):', apiKey.substring(0, 5) + '...');
      
      // API isteğini dene
      const response = await fetch(`${apiUrl}/chat/completions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${apiKey}`
        },
        body: JSON.stringify({
          model: 'gpt-3.5-turbo',
          messages: [
            {
              role: 'system',
              content: 'Sen bir podcast diyaloğu oluşturan yardımcısın.'
            },
            {
              role: 'user',
              content: prompt
            }
          ],
          temperature: 0.7,
          max_tokens: 4000
        }),
      });

      // Hata durumunda detaylı bilgi ver
      if (!response.ok) {
        console.error('OpenAI API hata durumu:', response.status, response.statusText);
        
        try {
          const errorData = await response.json();
          console.error('OpenAI API hata yanıtı:', JSON.stringify(errorData));
          console.error('Hata mesajı:', errorData.error?.message || `HTTP Hata: ${response.status}`);
        } catch (jsonError) {
          console.error('OpenAI API yanıtı ayrıştırılamadı:', jsonError);
          console.error('Ham hata:', `API yanıtı işlenemedi: ${response.status} ${response.statusText}`);
        }
        
        // API hatası varsa boş içerik döndür
        console.log('API hatası nedeniyle boş içerik döndürülüyor');
        return fallbackContent;
      }

      // Başarılı yanıtı işle
      const data = await response.json();
      
      if (!data.choices || data.choices.length === 0) {
        console.error('OpenAI API boş yanıt döndü:', data);
        return fallbackContent;
      }

      const generatedText = data.choices[0].message.content;
      
      if (!generatedText) {
        console.error('OpenAI API geçersiz yanıt döndü:', data);
        return fallbackContent;
      }

      console.log('OpenAI podcast diyaloğu başarıyla oluşturuldu.');
      return generatedText;
    } catch (fetchError) {
      // Ağ veya diğer hatalar
      console.error('OpenAI API isteği sırasında hata:', fetchError);
      
      // Hata durumunda boş içerik döndür
      console.log('Hata nedeniyle boş içerik döndürülüyor');
      return fallbackContent;
    }
  } catch (error) {
    console.error('OpenAI dialog generation error:', error);
    
    // Herhangi bir hata durumunda boş içerik döndür
    return '';
  }
}

/**
 * OpenAI API ile web sayfasından podcast scripti oluşturur
 */
export async function generatePodcastFromUrl(
  url: string,
  options: DialogOptions = {}
): Promise<string> {
  try {
    const apiKey = process.env.NEXT_PUBLIC_OPENAI_API_KEY;
    
    if (!apiKey) {
      throw new Error('OpenAI API key bulunamadı');
    }

    const targetDuration = options.targetDuration || 10; // Varsayılan 10 dakika
    const outputLanguage = options.outputLanguage || 'Türkçe';
    
    // WebBrowser desteği ile GPT-4'ü kullan
    const response = await fetch(`${process.env.NEXT_PUBLIC_OPENAI_API_URL}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`
      },
      body: JSON.stringify({
        model: 'gpt-4-turbo',
        messages: [
          {
            role: 'system',
            content: 'Sen bir podcast diyaloğu oluşturan yardımcısın.'
          },
          {
            role: 'user',
            content: `Bu web sayfasını oku ve içeriğinden ${targetDuration} dakikalık bir podcast scripti oluştur: ${url}.
Podcast diyaloğu ${outputLanguage} dilinde olmalı ve iki sunucu arasında geçmeli: Murat (Erkek) ve Elif (Kadın).
Her konuşmacının cümlesi yeni bir satırda başlamalı ve "Erkek:" veya "Kadın:" öneki kullanılmalı.`
          }
        ],
        temperature: 0.7,
        max_tokens: 4000
      }),
    });

    const data = await response.json();
    
    if (!response.ok) {
      throw new Error(data.error?.message || 'OpenAI API ile podcast scripti oluşturulamadı');
    }

    if (!data.choices || data.choices.length === 0) {
      throw new Error('OpenAI API boş yanıt döndü');
    }

    const generatedText = data.choices[0].message.content;
    
    if (!generatedText) {
      throw new Error('OpenAI API geçersiz yanıt döndü');
    }

    return generatedText;
  } catch (error) {
    console.error('OpenAI web generation error:', error);
    throw error;
  }
} 