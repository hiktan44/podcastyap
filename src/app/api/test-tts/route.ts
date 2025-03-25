import { NextRequest, NextResponse } from 'next/server';

// TTS servislerini test eden endpoint
export async function POST(req: NextRequest) {
  try {
    const { text, service } = await req.json();
    
    if (!text) {
      return NextResponse.json({
        success: false,
        message: 'Metin gönderilmedi'
      }, { status: 400 });
    }
    
    if (service === 'elevenlabs') {
      return await testElevenLabsTTS(text);
    } else if (service === 'openai') {
      return await testOpenAITTS(text);
    } else {
      return NextResponse.json({
        success: false,
        message: 'Geçersiz servis, "elevenlabs" veya "openai" kullanın'
      }, { status: 400 });
    }
  } catch (error) {
    console.error('Test TTS hatası:', error);
    return NextResponse.json({
      success: false,
      message: `TTS testi sırasında hata: ${error.message}`
    }, { status: 500 });
  }
}

// ElevenLabs TTS testi
async function testElevenLabsTTS(text: string) {
  const elevenlabsKey = process.env.NEXT_PUBLIC_ELEVENLABS_API_KEY;
  const elevenlabsUrl = process.env.NEXT_PUBLIC_ELEVENLABS_API_URL;
  
  if (!elevenlabsKey || elevenlabsKey === 'BURAYA_ÇALIŞAN_API_ANAHTARINIZI_YAZIN') {
    return NextResponse.json({
      success: false,
      message: 'ElevenLabs API anahtarı geçersiz veya bulunamadı'
    }, { status: 400 });
  }
  
  if (!elevenlabsUrl) {
    return NextResponse.json({
      success: false,
      message: 'ElevenLabs API URL tanımlanmamış'
    }, { status: 400 });
  }
  
  try {
    // ElevenLabs'ten ses listesini al (seslerden birini kullanacağız)
    const voicesResponse = await fetch(`${elevenlabsUrl}/voices`, {
      method: 'GET',
      headers: {
        'Accept': 'application/json',
        'xi-api-key': elevenlabsKey
      }
    });
    
    if (!voicesResponse.ok) {
      const errorText = await voicesResponse.text();
      return NextResponse.json({
        success: false,
        message: `ElevenLabs API ses listesi hatası: ${voicesResponse.status}`,
        error: errorText
      }, { status: voicesResponse.status });
    }
    
    const voicesData = await voicesResponse.json();
    
    if (!voicesData.voices || !voicesData.voices.length) {
      return NextResponse.json({
        success: false,
        message: 'ElevenLabs hesabınızda kullanılabilir ses bulunamadı'
      }, { status: 404 });
    }
    
    // İlk sesi kullan
    const voiceId = voicesData.voices[0].voice_id;
    
    // TTS çağrısını yap
    const ttsResponse = await fetch(`${elevenlabsUrl}/text-to-speech/${voiceId}`, {
      method: 'POST',
      headers: {
        'Accept': 'audio/mpeg',
        'xi-api-key': elevenlabsKey,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        text,
        model_id: 'eleven_multilingual_v2',
        voice_settings: {
          stability: 0.75,
          similarity_boost: 0.75
        }
      })
    });
    
    if (!ttsResponse.ok) {
      const errorText = await ttsResponse.text();
      return NextResponse.json({
        success: false,
        message: `ElevenLabs TTS hatası: ${ttsResponse.status}`,
        error: errorText
      }, { status: ttsResponse.status });
    }
    
    // Başarılı
    return new NextResponse(await ttsResponse.arrayBuffer(), {
      status: 200,
      headers: {
        'Content-Type': 'audio/mpeg',
        'Cache-Control': 'no-cache'
      }
    });
  } catch (error) {
    console.error('ElevenLabs TTS hatası:', error);
    return NextResponse.json({
      success: false,
      message: `ElevenLabs TTS hatası: ${error.message}`
    }, { status: 500 });
  }
}

// OpenAI TTS testi
async function testOpenAITTS(text: string) {
  const openaiKey = process.env.NEXT_PUBLIC_OPENAI_API_KEY;
  
  if (!openaiKey || openaiKey === 'your-openai-api-key-here') {
    return NextResponse.json({
      success: false,
      message: 'OpenAI API anahtarı geçersiz veya bulunamadı'
    }, { status: 400 });
  }
  
  try {
    // OpenAI TTS API çağrısını yap
    const ttsResponse = await fetch('https://api.openai.com/v1/audio/speech', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${openaiKey}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        model: 'tts-1',
        input: text,
        voice: 'alloy',
        response_format: 'mp3'
      })
    });
    
    if (!ttsResponse.ok) {
      const errorText = await ttsResponse.text();
      return NextResponse.json({
        success: false,
        message: `OpenAI TTS hatası: ${ttsResponse.status}`,
        error: errorText
      }, { status: ttsResponse.status });
    }
    
    // Başarılı
    return new NextResponse(await ttsResponse.arrayBuffer(), {
      status: 200,
      headers: {
        'Content-Type': 'audio/mpeg',
        'Cache-Control': 'no-cache'
      }
    });
  } catch (error) {
    console.error('OpenAI TTS hatası:', error);
    return NextResponse.json({
      success: false,
      message: `OpenAI TTS hatası: ${error.message}`
    }, { status: 500 });
  }
} 