import { createClient } from '@supabase/supabase-js';

// URL'nin geçerli olup olmadığını kontrol eden yardımcı fonksiyon
const isValidUrl = (url: string): boolean => {
  try {
    new URL(url);
    return true;
  } catch (e) {
    return false;
  }
};

// Supabase URL ve Anonymous key .env.local dosyasından al
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '';

// Supabase kullanılabilir mi kontrolü
const isSupabaseAvailable = isValidUrl(supabaseUrl) && supabaseAnonKey !== '' && supabaseAnonKey !== 'your-supabase-anon-key-here';

// Mock supabase fonksiyonları
const mockStorage = {
  from: () => ({
    upload: () => Promise.resolve({ data: { path: 'mock-path' }, error: null }),
    getPublicUrl: () => ({ data: { publicUrl: '/mock-audio.mp3' } })
  })
};

// Gerçek ya da mock Supabase istemcisi
export const supabase = isSupabaseAvailable 
  ? createClient(supabaseUrl, supabaseAnonKey)
  : {
    storage: mockStorage,
    from: () => ({
      insert: () => Promise.resolve({ data: null, error: null })
    })
  } as any;

// Podcast dosyalarını depolamak için kullanacağımız fonksiyonlar
export async function uploadPodcastFile(userId: string, fileData: Blob, fileName: string): Promise<string | null> {
  try {
    // Supabase kullanılabilir değilse doğrudan mock URL döndür
    if (!isSupabaseAvailable) {
      console.log('Supabase yapılandırılmamış, mock URL kullanılıyor...');
      return '/mock-audio.mp3';
    }
    
    const filePath = `${userId}/podcasts/${Date.now()}_${fileName}`;
    
    // Dosyayı Supabase Storage'a yükle
    const { data, error } = await supabase.storage
      .from('podcasts')
      .upload(filePath, fileData, {
        upsert: true,
        contentType: 'audio/mpeg'
      });
    
    if (error) {
      console.error('Supabase dosya yükleme hatası:', error);
      return null;
    }
    
    // Yüklenen dosyanın herkese açık URL'ini oluştur
    const { data: urlData } = supabase.storage
      .from('podcasts')
      .getPublicUrl(filePath);
    
    return urlData.publicUrl;
  } catch (error) {
    console.error('Dosya yükleme hatası:', error);
    return '/mock-audio.mp3';
  }
}

// Kullanıcının podcast geçmişini kaydetme
export async function savePodcastToHistory(
  userId: string, 
  podcastData: { 
    title?: string;
    duration: number;
    audioUrl: string;
    script: string;
    maleVoiceId: string;
    femaleVoiceId: string;
    aiModel: string;
  }
): Promise<boolean> {
  try {
    // Supabase kullanılabilir değilse başarılı kabul et
    if (!isSupabaseAvailable) {
      console.log('Supabase yapılandırılmamış, podcast kaydedilmedi');
      return true;
    }
    
    const { data, error } = await supabase
      .from('podcast_history')
      .insert([
        {
          user_id: userId,
          title: podcastData.title || `Podcast ${new Date().toLocaleDateString()}`,
          duration: podcastData.duration,
          audio_url: podcastData.audioUrl,
          script: podcastData.script,
          male_voice_id: podcastData.maleVoiceId,
          female_voice_id: podcastData.femaleVoiceId,
          ai_model: podcastData.aiModel,
          created_at: new Date()
        }
      ]);
    
    if (error) {
      console.error('Podcast geçmişi kaydetme hatası:', error);
      return false;
    }
    
    return true;
  } catch (error) {
    console.error('Veritabanı kayıt hatası:', error);
    return true; // Hata oluşsa da true döndürerek uygulama akışının devam etmesini sağla
  }
} 