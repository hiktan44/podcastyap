interface DialogOptions {
  targetDuration?: number;
  personalities?: string[];
  outputLanguage?: string;
}

interface AIServiceOptions {
  targetDuration?: number;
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
    // PDF veya yüklenen dosya içeriğini düzgün biçimlendirmeye çalışalım
    console.log('Kaynak metin işleniyor (ilk 100 karakter):', text.substring(0, 100) + '...');
    
    // Yüklenen içeriği kullanmak tercih edilir, sadece boş içerik durumunda yedek içerik kullanılır
    if (!text || text.trim().length < 50) {
      console.error('Kaynak içerik çok kısa veya boş');
      return getFallbackContent(options.targetDuration || 5);
    }
    
    // API ile iletişim kurarken herhangi bir sorun olursa varsayılan içeriği döndürür
    try {
      let podcastText = '';
      if (process.env.NEXT_PUBLIC_GOOGLE_GEMINI_API_KEY) {
        try {
          console.log('Gemini 4 Hydrogen API ile podcast diyaloğu oluşturuluyor...');
          podcastText = await generateCustomPodcastDialog(text, options);
        } catch (geminiError) {
          console.error('Gemini API hatası, OpenAI yedeği deneniyor:', geminiError);
        }
      }

      if (!podcastText) {
        console.log('OpenAI API yedeği ile podcast diyaloğu oluşturuluyor...');
        podcastText = await fallbackToOpenAI(text, options);
      }
      
      // Oluşturulan podcast metnini kontrol et
      if (containsErkekKadin(podcastText)) {
        console.log('Podcast metni oluşturuldu, "Erkek:" ve "Kadın:" etiketleri bulunuyor');
        return podcastText;
      } else {
        // Metin var ama etiketler eksik, etiketleri ekleyelim
        console.log('Oluşturulan metinde etiketler eksik, düzeltiliyor...');
        return formatPodcastDialogue(podcastText);
      }
    } catch (error) {
      console.error('API ile iletişim kurarken hata:', error);
      
      // Yüklenen içeriği doğrudan biçimlendir
      console.log('API hatası nedeniyle metin doğrudan biçimlendiriliyor...');
      return formatPodcastTextFromRaw(text, options.targetDuration || 5);
    }
  } catch (error) {
    console.error('Podcast diyaloğu oluşturulurken üst düzey hata:', error);
    
    // Son çare - varsayılan içeriği döndür
    console.log('Kritik hata nedeniyle varsayılan içerik kullanılıyor...');
    return getFallbackContent(options.targetDuration || 5);
  }
}

/**
 * Metin içinde "Erkek:" ve "Kadın:" etiketlerini kontrol et
 */
function containsErkekKadin(text: string): boolean {
  if (!text) return false;
  return text.includes('Erkek:') && text.includes('Kadın:');
}

/**
 * Yüklenen ham metni podcast formatına dönüştürür
 */
function formatPodcastTextFromRaw(
  rawText: string, 
  targetDuration: number = 5
): string {
  // Paragrafları ayır
  const paragraphs = rawText.split(/\n\s*\n/);
  
  // Metin çok kısaysa, fazladan paragraf ekleyin
  const effectiveParagraphs = paragraphs.filter(p => p.trim().length > 0);
  
  if (effectiveParagraphs.length < 2) {
    return getFallbackContent(targetDuration);
  }
  
  // Paragrafları erkek ve kadın konuşmalarına dönüştür
  let result = '';
  let isErkek = true; // İlk konuşma erkekten başlasın
  
  // Giriş cümlesi ekle
  result += 'Erkek: Merhaba değerli dinleyiciler, podcast yayınımıza hoş geldiniz. Bugün size önemli bir konudan bahsedeceğiz.\n\n';
  result += 'Kadın: Evet, gerçekten ilginç bir konu üzerine konuşacağız. Başlayalım mı?\n\n';
  
  effectiveParagraphs.forEach(paragraph => {
    if (paragraph.trim().length === 0) return;
    
    // Paragrafı erkek ve kadın söylemlerine böl
    const sentences = paragraph.split(/(?<=[.!?])\s+/);
    
    sentences.forEach(sentence => {
      if (sentence.trim().length === 0) return;
      
      if (isErkek) {
        result += `Erkek: ${sentence.trim()}\n\n`;
      } else {
        result += `Kadın: ${sentence.trim()}\n\n`;
      }
      
      isErkek = !isErkek; // Konuşmacıyı değiştir
    });
  });
  
  // Sonuç cümlesi ekle
  result += 'Erkek: Bizi dinlediğiniz için teşekkür ederiz.\n\n';
  result += 'Kadın: Bir sonraki bölümde tekrar görüşmek üzere!';
  
  return result;
}

/**
 * Podcast metnine Erkek ve Kadın etiketleri ekler
 */
function formatPodcastDialogue(text: string): string {
  if (!text || text.trim().length === 0) {
    return getFallbackContent(5);
  }
  
  // Metni satırlara ayır
  const lines = text.split('\n');
  let result = '';
  let isErkek = true; // İlk satır erkek olsun
  
  // İlk birkaç satırı ekle (giriş cümleleri)
  result += 'Erkek: Merhaba değerli dinleyiciler, podcast yayınımıza hoş geldiniz.\n\n';
  result += 'Kadın: Bugün sizlerle çok önemli bir konuyu ele alacağız.\n\n';
  
  // Ana metni işle
  lines.forEach(line => {
    if (!line.trim()) {
      result += '\n';
      return;
    }
    
    // Satırda zaten etiket varsa olduğu gibi kullan
    if (line.startsWith('Erkek:') || line.startsWith('Kadın:')) {
      result += line + '\n\n';
      // Bir sonraki konuşmacıyı belirle
      isErkek = !line.startsWith('Erkek:');
    } else {
      // Etiket yoksa, sırayla ekle
      if (isErkek) {
        result += `Erkek: ${line.trim()}\n\n`;
      } else {
        result += `Kadın: ${line.trim()}\n\n`;
      }
      isErkek = !isErkek; // Konuşmacıyı değiştir
    }
  });
  
  // Kapanış cümleleri ekle (eğer yeterli satır yoksa)
  if (lines.length < 10) {
    result += 'Erkek: Bizi dinlediğiniz için teşekkür ederiz.\n\n';
    result += 'Kadın: Bir sonraki bölümde tekrar görüşmek üzere!';
  }
  
  return result;
}

/**
 * Varsayılan içerik oluşturur
 */
function getFallbackContent(targetDuration: number = 5): string {
  // Boş podcast script metni döndür
  return '';
}

/**
 * OpenAI'ye yedekleme
 */
async function fallbackToOpenAI(
  text: string, 
  options: { targetDuration?: number; outputLanguage?: string }
): Promise<string> {
  // Varsayılan podcast metni - her durumda bir içerik döndürebilmek için
  const fallbackContent = '';
  
  try {
    console.log('OpenAI API ile podcast diyaloğu oluşturuluyor...');
    
    const openaiKey = process.env.NEXT_PUBLIC_OPENAI_API_KEY;
    const openaiUrl = process.env.NEXT_PUBLIC_OPENAI_API_URL || 'https://api.openai.com/v1';
    
    if (!openaiKey || openaiKey === 'your-openai-api-key-here' || openaiKey.includes('sk-proj')) {
      console.warn('OpenAI API anahtarı geçersiz, varsayılan içerik döndürülüyor.');
      return fallbackContent;
    }
    
    const targetDuration = options.targetDuration || 10;
    const language = options.outputLanguage || 'tr';
    
    const languageInstructions = language === 'tr' 
      ? 'Diyalog Türkçe olmalı' 
      : `Diyalog ${language} dilinde olmalı`;
    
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
      // Ağ isteği yaparken alınabilecek bütün hataları yakalayalım
      console.log('OpenAI API isteği gönderiliyor...');
      console.log('API URL:', openaiUrl);
      
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 30000); // 30 saniye zaman aşımı
      
      const response = await fetch(`${openaiUrl}/chat/completions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${openaiKey}`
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
        signal: controller.signal
      }).finally(() => clearTimeout(timeoutId));
      
      // Hata durumunda varsayılan içeriği döndür
      if (!response.ok) {
        console.error('OpenAI API hata durumu:', response.status, response.statusText);
        
        try {
          const errorText = await response.text();
          console.error('OpenAI API ham hata yanıtı:', errorText);
          
          // Eğer JSON olarak ayrıştırılabiliyorsa detaylı hata bilgisini logla
          try {
            const errorData = JSON.parse(errorText);
            console.error('OpenAI API ayrıştırılmış hata:', errorData);
          } catch {
            // JSON ayrıştırma başarısız - önemli değil
          }
        } catch {
          // Yanıt metni alınamadı
          console.error('OpenAI API yanıt metni alınamadı');
        }
        
        console.log('API hatası nedeniyle varsayılan içerik kullanılıyor');
        return fallbackContent;
      }
      
      // Yanıtı alıp işle, her adımda hata kontrolü yap
      try {
        const responseText = await response.text();
        
        // Boş yanıt kontrolü
        if (!responseText || responseText.trim() === '') {
          console.error('OpenAI API boş yanıt döndü');
          return fallbackContent;
        }
        
        // JSON ayrıştırma dene
        try {
          const data = JSON.parse(responseText);
          
          if (!data.choices || data.choices.length === 0) {
            console.error('OpenAI API geçersiz yanıt formatı:', data);
            return fallbackContent;
          }
          
          const generatedText = data.choices[0]?.message?.content;
          
          if (!generatedText) {
            console.error('OpenAI API metin içermeyen yanıt döndü:', data);
            return fallbackContent;
          }
          
          console.log('OpenAI podcast diyaloğu başarıyla oluşturuldu');
          return generatedText;
        } catch (jsonError) {
          // JSON ayrıştırma hatası
          console.error('OpenAI API yanıtı JSON olarak ayrıştırılamadı:', jsonError);
          console.error('Ham yanıt:', responseText.substring(0, 200) + '...');
          return fallbackContent;
        }
      } catch (textError) {
        // Yanıt metni alma hatası
        console.error('OpenAI API yanıt metni işleme hatası:', textError);
        return fallbackContent;
      }
    } catch (fetchError) {
      // Ağ hatası
      console.error('OpenAI API ağ hatası:', fetchError);
      console.log('Ağ hatası nedeniyle varsayılan içerik kullanılıyor');
      return fallbackContent;
    }
  } catch (error) {
    // En üst seviye hata yakalama
    console.error('OpenAI yedek podcast diyaloğu oluşturma üst seviye hatası:', error);
    console.log('Kritik hata nedeniyle varsayılan içerik kullanılıyor');
    return fallbackContent;
  }
}

/**
 * Özel formatlı metinden podcast diyaloğu oluşturur
 * Bu özel format ile gerçek konuşmacılar, tonlama vb özellikleri belirtebiliriz
 */
export async function generateCustomPodcastDialog(
  text: string,
  options: {
    targetDuration?: number;
    outputLanguage?: string;
    instructions?: string;
  }
): Promise<string> {
  try {
    const apiKey = process.env.NEXT_PUBLIC_GOOGLE_GEMINI_API_KEY;
    
    if (!apiKey) {
      throw new Error('Google Gemini API key bulunamadı');
    }
    
    const targetDuration = options.targetDuration || 10;
    const language = options.outputLanguage || 'tr';
    const customInstructions = options.instructions || '';
    
    const languageInstructions = language === 'tr' 
      ? 'Diyalog Türkçe olmalı' 
      : `Diyalog ${language} dilinde olmalı`;
    
    // Özel talimatlarla prompt oluştur
    const prompt = `
Aşağıdaki metni, ${targetDuration} dakika uzunluğunda bir podcast diyaloğuna dönüştür.

Sunucular:
1. Murat (Erkek): Tecrübeli bir podcast sunucusu. Konuları derinlemesine ele alır.
2. Elif (Kadın): Akıcı anlatımı olan, konuları basitleştirmeyi seven bir sunucu.

Format Kuralları:
1. Her konuşmacının cümlesi yeni bir satırda başlamalı
2. Erkek sunucu için "Erkek:", kadın sunucu için "Kadın:" prefixi kullan
3. TAMAMEN ${targetDuration} DAKİKA UZUNLUĞUNDA bir podcast olacak şekilde hazırla
4. ${languageInstructions}
5. ${customInstructions}

İşlenecek metin:
${text}
    `;

    // Gemini 4 Hydrogen API endpoint
    const baseUrl = (
      process.env.NEXT_PUBLIC_GOOGLE_GEMINI_API_URL ||
      'https://generativelanguage.googleapis.com/v1beta'
    ).replace(/\/$/, '');
    const model =
      process.env.NEXT_PUBLIC_GEMINI_TEXT_MODEL ||
      process.env.GEMINI_TEXT_MODEL ||
      'gemini-4-hydrogen';

    const response = await fetch(
      `${baseUrl}/models/${model}:generateContent?key=${apiKey}`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          contents: [
            {
              parts: [
                {
                  text: prompt
                }
              ]
            }
          ],
          generationConfig: {
            maxOutputTokens: 16384,
            thinkingConfig: {
              thinkingLevel: 'LOW',
            },
          }
        }),
      }
    );

    if (!response.ok) {
      const errorText = await response.text();
      console.error('Gemini özel dialog API hatası:', response.status, errorText);
      let errorData = {};
      try {
        errorData = JSON.parse(errorText);
      } catch (_) {
        // JSON parse hatası - text olarak kullan
      }
      throw new Error(`Gemini API hatası: ${response.status} ${JSON.stringify(errorData)}`);
    }

    const data = await response.json();
    
    if (!data.candidates || data.candidates.length === 0) {
      throw new Error('Gemini API boş yanıt döndü');
    }

    const parts = data.candidates[0].content?.parts ?? [];
    const generatedText = parts
      .filter((p: { thought?: boolean; text?: string }) => !p.thought && typeof p.text === 'string')
      .map((p: { text: string }) => p.text)
      .join('')
      .trim();
    
    if (!generatedText) {
      throw new Error('Gemini API geçersiz yanıt döndü');
    }

    return generatedText;
  } catch (error) {
    console.error('Gemini özel diyalog oluşturma hatası:', error);
    throw error;
  }
} 