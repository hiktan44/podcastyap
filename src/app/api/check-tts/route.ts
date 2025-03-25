import { NextRequest, NextResponse } from 'next/server';

// API bağlantılarını test eden endpoint
export async function GET(req: NextRequest) {
  const results = {
    elevenlabs: { success: false, message: '', error: null },
    openai: { success: false, message: '', error: null }
  };

  // ElevenLabs API testi
  try {
    const elevenlabsKey = process.env.NEXT_PUBLIC_ELEVENLABS_API_KEY;
    const elevenlabsUrl = process.env.NEXT_PUBLIC_ELEVENLABS_API_URL;
    
    if (!elevenlabsKey || elevenlabsKey === 'BURAYA_ÇALIŞAN_API_ANAHTARINIZI_YAZIN' || elevenlabsKey === 'your-elevenlabs-api-key-here') {
      results.elevenlabs.message = 'ElevenLabs API anahtarı geçersiz veya bulunamadı';
    } else if (!elevenlabsUrl) {
      results.elevenlabs.message = 'ElevenLabs API URL tanımlanmamış';
    } else {
      // ElevenLabs API'sine basit bir istek yap (sesler listesini al)
      const response = await fetch(`${elevenlabsUrl}/voices`, {
        method: 'GET',
        headers: {
          'Accept': 'application/json',
          'xi-api-key': elevenlabsKey
        }
      });
      
      if (response.ok) {
        results.elevenlabs.success = true;
        results.elevenlabs.message = 'ElevenLabs API bağlantısı başarılı';
      } else {
        const errorText = await response.text();
        results.elevenlabs.message = `ElevenLabs API hatası: ${response.status}`;
        results.elevenlabs.error = errorText;
      }
    }
  } catch (error) {
    results.elevenlabs.message = 'ElevenLabs API bağlantısı sırasında hata oluştu';
    results.elevenlabs.error = error.message;
  }
  
  // OpenAI API testi
  try {
    const openaiKey = process.env.NEXT_PUBLIC_OPENAI_API_KEY;
    
    if (!openaiKey || openaiKey === 'your-openai-api-key-here') {
      results.openai.message = 'OpenAI API anahtarı geçersiz veya bulunamadı';
    } else {
      // OpenAI API'sine basit bir istek yap (modeller listesini al)
      const response = await fetch('https://api.openai.com/v1/models', {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${openaiKey}`,
          'Content-Type': 'application/json'
        }
      });
      
      if (response.ok) {
        results.openai.success = true;
        results.openai.message = 'OpenAI API bağlantısı başarılı';
      } else {
        const errorText = await response.text();
        results.openai.message = `OpenAI API hatası: ${response.status}`;
        results.openai.error = errorText;
      }
    }
  } catch (error) {
    results.openai.message = 'OpenAI API bağlantısı sırasında hata oluştu';
    results.openai.error = error.message;
  }

  return NextResponse.json(results);
} 