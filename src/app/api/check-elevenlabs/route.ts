import { NextRequest, NextResponse } from 'next/server';
import { fetchWithRetry } from '@/lib/api-client';

export async function GET(req: NextRequest) {
  try {
    // API anahtarını ve URL'i al
    const apiKey = process.env.NEXT_PUBLIC_ELEVENLABS_API_KEY;
    const apiUrl = process.env.NEXT_PUBLIC_ELEVENLABS_API_URL;
    
    // API anahtarı kontrolü
    if (!apiKey || apiKey === 'BURAYA_ÇALIŞAN_API_ANAHTARINIZI_YAZIN') {
      return NextResponse.json({
        success: false,
        message: 'ElevenLabs API anahtarı bulunamadı veya değiştirilmemiş'
      }, { status: 400 });
    }
    
    // API URL kontrolü
    if (!apiUrl) {
      return NextResponse.json({
        success: false,
        message: 'ElevenLabs API URL tanımlanmamış'
      }, { status: 400 });
    }
    
    console.log('ElevenLabs API bağlantı testi yapılıyor...');
    console.log('API URL:', apiUrl);
    console.log('API Key (ilk 4 karakter):', apiKey.substring(0, 4) + '...');
    
    // Güvenilir API istemcisi ile API'ye bağlan
    const response = await fetchWithRetry(`${apiUrl}/voices`, {
      method: 'GET',
      headers: {
        'Accept': 'application/json',
        'xi-api-key': apiKey,
        'Content-Type': 'application/json'
      }
    });
    
    console.log('API yanıt durumu:', response.status);
    
    // API yanıtını kontrol et
    if (!response.ok) {
      const errorText = await response.text();
      console.error('ElevenLabs API hata yanıtı:', errorText);
      
      return NextResponse.json({
        success: false,
        message: `API hatası: ${response.status} ${response.statusText}`,
        error: errorText
      }, { status: response.status });
    }
    
    // Başarılı yanıt
    const data = await response.json();
    const voiceCount = data.voices?.length || 0;
    
    return NextResponse.json({
      success: true,
      message: `ElevenLabs API bağlantısı başarılı! ${voiceCount} ses bulundu.`,
      voices: data.voices?.slice(0, 3) // İlk 3 sesi göster
    });
    
  } catch (error) {
    console.error('API test hatası:', error);
    
    return NextResponse.json({
      success: false,
      message: error instanceof Error ? error.message : 'Bilinmeyen bir hata oluştu'
    }, { status: 500 });
  }
} 