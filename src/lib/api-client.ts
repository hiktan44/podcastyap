/**
 * API istekleri için yardımcı fonksiyonlar
 */

// Header değerlerini temizleyen yardımcı fonksiyon
const sanitizeHeaders = (headers: Record<string, string>): Record<string, string> => {
  const cleanedHeaders: Record<string, string> = {};
  
  // Her bir header değerini kontrol et ve temizle
  Object.keys(headers).forEach(key => {
    // Önce unicode karakterler için kontrol
    const value = headers[key];
    
    // Eğer değer geçerliyse, temizlenmiş headers'a ekle
    if (value !== undefined && value !== null) {
      // ASCII karakterlerine çevir (aksanları kaldır)
      const cleanValue = value
        .normalize('NFD') 
        .replace(/[\u0300-\u036f]/g, '') // Aksanları kaldır
        .replace(/[^\x00-\x7F]/g, '');    // ASCII olmayan karakterleri kaldır
      
      cleanedHeaders[key] = cleanValue;
    }
  });
  
  return cleanedHeaders;
};

// ElevenLabs API'sine güvenilir erişim için özelleştirilmiş fetch fonksiyonu
export async function fetchWithRetry(
  url: string, 
  options: RequestInit, 
  maxAttempts: number = 3
): Promise<Response> {
  let attempt = 0;
  let lastError: Error | null = null;
  
  while (attempt < maxAttempts) {
    try {
      // Bağlantı isteği
      console.log(`API isteği yapılıyor (${attempt + 1}/${maxAttempts}): ${url}`);
      
      // Header değerlerini temizle
      const sanitizedHeaders = options.headers ? 
        sanitizeHeaders(options.headers as Record<string, string>) : 
        {};
      
      // Temel başlıkları sağla
      const baseOptions: RequestInit = {
        ...options,
        headers: sanitizedHeaders,
        // Bağlantı hatası durumunda 15 saniye timeout
        signal: AbortSignal.timeout(15000),
      };
      
      // API isteği
      const response = await fetch(url, baseOptions);
      
      // Başarılı ise cevabı döndür
      return response;
    } catch (error) {
      lastError = error as Error;
      console.error(`İstek hatası (${attempt + 1}/${maxAttempts}):`, error);
      
      // Son deneme değilse bekle ve tekrar dene
      if (attempt < maxAttempts - 1) {
        const waitTime = Math.pow(2, attempt) * 1000;
        console.log(`${waitTime / 1000} saniye bekleniyor ve tekrar deneniyor...`);
        await new Promise(resolve => setTimeout(resolve, waitTime));
      }
    }
    
    attempt++;
  }
  
  // Tüm denemeler başarısız olduysa hata fırlat
  throw lastError || new Error('Bilinmeyen bir hata oluştu');
}

// Basit HTTP GET isteği
export async function simpleGetRequest(url: string, apiKey?: string): Promise<any> {
  try {
    // Temel header bilgilerini hazırla
    const headers: Record<string, string> = {
      'Accept': 'application/json',
      'Content-Type': 'application/json'
    };
    
    // API anahtarı varsa ekle
    if (apiKey) {
      headers['Authorization'] = `Bearer ${apiKey}`;
    }
    
    // İsteği gönder
    const response = await fetch(url, {
      method: 'GET',
      headers
    });
    
    if (!response.ok) {
      throw new Error(`HTTP Hatası: ${response.status}`);
    }
    
    return await response.json();
  } catch (error) {
    console.error('GET isteği hatası:', error);
    throw error;
  }
}

// CORS hatasını atlayıp API'ye direkt erişmek için proxy sunucu kullanma
export async function fetchWithCorsProxy(
  url: string, 
  options: RequestInit
): Promise<Response> {
  // CORS proxy servisleri
  const corsProxies = [
    'https://api.allorigins.win/raw?url=',
    'https://corsproxy.io/?',
    'https://cors-anywhere.herokuapp.com/'
  ];
  
  // Birkaç proxy dene
  for (const proxy of corsProxies) {
    try {
      console.log(`CORS proxy kullanılıyor: ${proxy}`);
      const proxyUrl = `${proxy}${encodeURIComponent(url)}`;
      
      // Header değerlerini temizle
      const sanitizedHeaders = options.headers ? 
        sanitizeHeaders(options.headers as Record<string, string>) : 
        {};
      
      return await fetch(proxyUrl, {
        ...options,
        headers: sanitizedHeaders
      });
    } catch (error) {
      console.error(`Proxy hatası (${proxy}):`, error);
      // Sonraki proxy'yi dene
    }
  }
  
  // Tüm proxyler başarısız olduysa direkt erişmeyi dene
  console.log('Tüm proxyler başarısız oldu, direkt bağlantı deneniyor');
  
  const baseHeaders = options.headers as Record<string, string>;
  const cleanHeaders = sanitizeHeaders(baseHeaders);
  
  return await fetch(url, {
    ...options,
    headers: cleanHeaders
  });
}

// Basit HTTP İstekleri
export async function get(url: string, headers: HeadersInit = {}): Promise<any> {
  try {
    const response = await fetchWithRetry(url, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
        ...headers
      }
    });
    
    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }
    
    return await response.json();
  } catch (error) {
    console.error('GET isteği başarısız:', error);
    throw error;
  }
}

export async function post(url: string, data: any, headers: HeadersInit = {}): Promise<any> {
  try {
    const response = await fetchWithRetry(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...headers
      },
      body: JSON.stringify(data)
    });
    
    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }
    
    return await response.json();
  } catch (error) {
    console.error('POST isteği başarısız:', error);
    throw error;
  }
} 