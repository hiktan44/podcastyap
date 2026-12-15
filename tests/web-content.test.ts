import { test } from 'node:test'
import assert from 'node:assert/strict'
import { classifyPlaceholder, extractMetaText, htmlToText, pickSiteLinks } from '@/server/web-fetch'
import { readWebPageWithGemini } from '@/server/gemini'
import { chunkTurns, parseDialogTurns } from '@/services/gemini-tts'

// Site taraması: içeriğini JavaScript ile yükleyen sayfalar, bot doğrulama sayfaları ve çok sayfalı okuma.

const SPA_SHELL = `<!doctype html><html><head><title>Çevirist — canlı çeviri</title>
<meta name="description" content="Toplantılarda bir saniye gecikmeyle canlı çeviri yapan yapay zekâ asistanı.">
<meta property="og:description" content="Toplantılarda bir saniye gecikmeyle canlı çeviri yapan yapay zekâ asistanı.">
<script type="application/ld+json">{"@type":"SoftwareApplication","name":"Çevirist","description":"Otuz dilde eşzamanlı konuşma çevirisi sunan bulut tabanlı hizmet."}</script>
</head><body><div id="root"></div><noscript>Bu uygulamayı kullanmak için tarayıcınızda betikleri açmanız gerekir.</noscript><script src="/app.js"></script></body></html>`

test('gövdesi boş (JavaScript ile yüklenen) sayfada meta açıklamaları yedek metin olur', () => {
  assert.equal(htmlToText(SPA_SHELL).text, '')
  const meta = extractMetaText(SPA_SHELL)
  assert.match(meta, /canlı çeviri yapan/)
  assert.match(meta, /Otuz dilde eşzamanlı/)
  // Aynı açıklama (description + og:description) iki kez eklenmez.
  assert.equal(meta.split('canlı çeviri yapan').length - 1, 1)
})

test('"JavaScript açın" ve bot doğrulama sayfaları gerçek içerik sayılmaz', () => {
  assert.equal(classifyPlaceholder('X', 'JavaScript is not available. Please enable JavaScript to continue.'), 'js')
  assert.equal(classifyPlaceholder('Attention Required! | Cloudflare', 'Sorry, you have been blocked'), 'challenge')
  assert.equal(classifyPlaceholder('Just a moment...', 'Checking your browser before accessing the site'), 'challenge')
  assert.equal(classifyPlaceholder('Blog', 'Bu yazıda podcast üretimini anlatıyoruz. '.repeat(10)), null)
  // Uzun, gerçek bir yazıda "captcha" kelimesi geçmesi sayfayı engelli yapmaz.
  assert.equal(classifyPlaceholder('Güvenlik', 'captcha nedir? '.repeat(300)), null)
})

test('site taraması: aynı sitedeki içerik sayfaları seçilir, giriş/yasal/başka site bağlantıları atılır', () => {
  const html = `
    <a href="/hakkimizda">Hakkımızda</a> <a href="/fiyatlandirma/">Fiyatlar</a> <a href="/blog/yeni-yazi">Yazı</a>
    <a href="/giris">Giriş</a> <a href="/gizlilik-politikasi">Gizlilik</a> <a href="/kullanim-kosullari">Koşullar</a>
    <a href="https://www.ornek.com/ozellikler">Özellikler</a> <a href="https://baska-site.com/hakkimizda">Başka</a>
    <a href="/dosya.pdf">PDF</a> <a href="/ara?q=x">Arama</a> <a href="#ust">Üst</a> <a href="/">Ana sayfa</a>
    <a href="mailto:a@ornek.com">E-posta</a> <a href="/a/b/c/d/e">Derin</a>`
  const links = pickSiteLinks(html, 'https://ornek.com/')
  assert.deepEqual(links.slice(0, 3), ['https://ornek.com/hakkimizda', 'https://www.ornek.com/ozellikler', 'https://ornek.com/fiyatlandirma'])
  assert.ok(links.includes('https://ornek.com/blog/yeni-yazi'))
  for (const blocked of ['giris', 'gizlilik', 'kosul', 'baska-site', '.pdf', '/ara', 'mailto', '/a/b/c/d/e']) {
    assert.ok(!links.some((link) => link.includes(blocked)), `${blocked} seçilmemeli`)
  }
  assert.ok(pickSiteLinks(html, 'https://ornek.com/', 2).length === 2)
})

async function withGemini<T>(reply: unknown, status: number, run: (calls: Array<{ url: string; body: Record<string, unknown> }>) => Promise<T>): Promise<T> {
  const calls: Array<{ url: string; body: Record<string, unknown> }> = []
  const original = globalThis.fetch
  const previousKey = process.env.GEMINI_API_KEY
  process.env.GEMINI_API_KEY = 'test-anahtari'
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    calls.push({ url: String(input), body: JSON.parse(String(init?.body ?? '{}')) })
    return new Response(JSON.stringify(reply), { status, headers: { 'content-type': 'application/json' } })
  }) as typeof fetch
  try {
    return await run(calls)
  } finally {
    globalThis.fetch = original
    if (previousKey === undefined) delete process.env.GEMINI_API_KEY
    else process.env.GEMINI_API_KEY = previousKey
  }
}

const PAGE_TEXT = 'Çevirist, toplantılarda canlı çeviri yapan bir hizmettir. '.repeat(8)

test('Gemini URL okuma: sayfa metni döner, istek url_context aracını kullanır', async () => {
  const reply = { steps: [
    { type: 'url_context_result', result: [{ url: 'https://cevirist.com/', status: 'success' }] },
    { type: 'model_output', content: [{ type: 'text', text: PAGE_TEXT }] },
  ] }
  await withGemini(reply, 200, async (calls) => {
    const text = await readWebPageWithGemini('https://cevirist.com/')
    assert.equal(text, PAGE_TEXT.trim())
    assert.match(calls[0].url, /\/interactions$/)
    assert.deepEqual(calls[0].body.tools, [{ type: 'url_context' }])
    assert.match(String(calls[0].body.input), /https:\/\/cevirist\.com\//)
  })
})

test('Gemini URL okuma: adres çekilemediyse, model "erişilemedi" dediyse ya da API hata verdiyse null', async () => {
  const failedFetch = { steps: [
    { type: 'url_context_result', result: [{ url: 'https://cevirist.com/', status: 'error' }] },
    { type: 'model_output', content: [{ type: 'text', text: PAGE_TEXT }] },
  ] }
  await withGemini(failedFetch, 200, async () => assert.equal(await readWebPageWithGemini('https://cevirist.com/'), null))
  const refused = { steps: [{ type: 'model_output', content: [{ type: 'text', text: 'ERISILEMEDI' }] }] }
  await withGemini(refused, 200, async () => assert.equal(await readWebPageWithGemini('https://cevirist.com/'), null))
  await withGemini({ error: { message: 'bad request' } }, 400, async () => assert.equal(await readWebPageWithGemini('https://cevirist.com/'), null))
})

test('senaryo konuşma sıralarına ayrılır ve seslendirme parçaları sınırı aşmaz', () => {
  const script = 'Erkek: Merhaba.\n\n**Kadın:** Hoş geldiniz.\nBu satır Kadın\'a eklenir.\nErkek: ' + 'Uzun bir cümle. '.repeat(300)
  const turns = parseDialogTurns(script)
  assert.deepEqual(turns.slice(0, 2).map((t) => t.speaker), ['male', 'female'])
  assert.match(turns[1].text, /eklenir/)
  const chunks = chunkTurns(turns)
  assert.ok(chunks.length > 1)
  for (const chunk of chunks) {
    assert.ok(chunk.reduce((total, turn) => total + turn.text.length, 0) <= 2000)
  }
})
