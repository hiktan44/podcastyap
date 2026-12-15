import { test } from 'node:test'
import assert from 'node:assert/strict'
import { classifyPlaceholder, extractMetaText, fetchWebPage, htmlToText, pickSiteLinks, WebFetchError, type PageFetcher } from '@/server/web-fetch'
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
  // İçerikte "captcha" ya da "access denied" geçmesi (kısa sayfada bile) sayfayı engelli yapmaz; başlıkta geçmesi yapar.
  assert.equal(classifyPlaceholder('İletişim', 'Bize yazın. Bu form reCAPTCHA ile korunmaktadır. '.repeat(5)), null)
  assert.equal(classifyPlaceholder('Hata iletileri', 'Sunucu "access denied" dönerse yetkinizi kontrol edin. '.repeat(5)), null)
  assert.equal(classifyPlaceholder('Access Denied', 'You do not have permission to access this page.'), 'challenge')
})

test('site taraması: aynı sitedeki içerik sayfaları seçilir, giriş/yasal/başka site bağlantıları atılır', () => {
  const html = `
    <a href="/hakkimizda">Hakkımızda</a> <a href="/fiyatlandirma/">Fiyatlar</a> <a href="/blog/yeni-yazi">Yazı</a>
    <a href="/giris">Giriş</a> <a href="/gizlilik-politikasi">Gizlilik</a> <a href="/kullanim-kosullari">Koşullar</a>
    <a href="https://www.ornek.com/ozellikler">Özellikler</a> <a href="https://baska-site.com/hakkimizda">Başka</a>
    <a href="/dosya.pdf">PDF</a> <a href="/ara?q=x">Arama</a> <a href="#ust">Üst</a> <a href="/">Ana sayfa</a>
    <a href="mailto:a@ornek.com">E-posta</a> <a href="/a/b/c/d/e">Derin</a>`
  const links = pickSiteLinks(html, 'https://ornek.com/')
  assert.deepEqual(links.slice(0, 3), ['https://ornek.com/hakkimizda', 'https://www.ornek.com/ozellikler', 'https://ornek.com/fiyatlandirma/'])
  assert.ok(links.includes('https://ornek.com/blog/yeni-yazi'))
  for (const blocked of ['giris', 'gizlilik', 'kosul', 'baska-site', '.pdf', '/ara', 'mailto', '/a/b/c/d/e']) {
    assert.ok(!links.some((link) => link.includes(blocked)), `${blocked} seçilmemeli`)
  }
  assert.ok(pickSiteLinks(html, 'https://ornek.com/', 2).length === 2)
  // Aynı sayfaya eğik çizgili ve çizgisiz iki bağlantı tek sayılır.
  assert.equal(pickSiteLinks('<a href="/urunler/">A</a><a href="/urunler">B</a>', 'https://ornek.com/').length, 1)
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

// Sahte site: sayfalar bellekten gelir (gerçek ağ isteği yok).
function fakeSite(pages: Record<string, string>): { fetcher: PageFetcher; requested: string[] } {
  const requested: string[] = []
  const fetcher: PageFetcher = async (url) => {
    const path = new URL(url).pathname.replace(/\/+$/, '') || '/'
    requested.push(path)
    const html = pages[path]
    if (html === undefined) throw new WebFetchError('Bu adreste bir sayfa bulunamadı (HTTP 404).', 'not_found')
    return { url, html, ...htmlToText(html) }
  }
  return { fetcher, requested }
}

const paragraph = (topic: string, n: number) => `<p>${`${topic} hakkında ayrıntılı bir açıklama cümlesi. `.repeat(n)}</p>`
const NAV = '<nav><a href="/hakkimizda">Hakkımızda</a><a href="/ozellikler">Özellikler</a><a href="/giris">Giriş</a><a href="/gizlilik">Gizlilik</a><a href="/yok">Yok</a></nav>'
const FOOTER_LINE = '<p>Tüm hakları saklıdır, Örnek Anonim Şirketi.</p>'

test('site taraması: ana sayfa + aynı sitedeki içerik sayfaları birleştirilir, tekrar eden satırlar atılır', async () => {
  const { fetcher, requested } = fakeSite({
    '/': `<head><title>Örnek</title></head><body>${NAV}<main>${paragraph('Ana sayfa', 6)}${FOOTER_LINE}</main></body>`,
    '/hakkimizda': `<head><title>Örnek</title></head><body>${NAV}${paragraph('Şirketin kuruluş hikâyesi', 8)}${FOOTER_LINE}</body>`,
    '/ozellikler': `<head><title>Özellikler</title></head><body>${NAV}${paragraph('Ürün özellikleri', 8)}${FOOTER_LINE}</body>`,
  })
  const page = await fetchWebPage('https://ornek.com/', fetcher)
  assert.equal(page.pages, 3)
  assert.equal(page.thin, undefined)
  assert.match(page.text, /Ana sayfa hakkında/)
  assert.match(page.text, /## hakkimizda\nŞirketin kuruluş hikâyesi/)
  assert.match(page.text, /## Özellikler\nÜrün özellikleri/)
  // Alt bilgi satırı yalnız bir kez geçer; giriş ve gizlilik sayfaları hiç istenmez; olmayan sayfa taramayı bozmaz.
  assert.equal(page.text.split('Tüm hakları saklıdır').length - 1, 1)
  assert.ok(!requested.includes('/giris') && !requested.includes('/gizlilik'))
  assert.ok(requested.includes('/yok'))
})

test('site taraması: zengin tek sayfa olduğu gibi kullanılır, boş sayfa "ince" ya da hata olur', async () => {
  const rich = fakeSite({ '/blog/yazi': `<title>Yazı</title><article>${paragraph('Uzun yazı', 80)}</article><a href="/hakkimizda">H</a>` })
  const article = await fetchWebPage('https://ornek.com/blog/yazi', rich.fetcher)
  assert.equal(article.pages, 1)
  assert.deepEqual(rich.requested, ['/blog/yazi'])

  // Gövdesi boş ama meta açıklaması olan sayfa: metin döner ve "ince" işaretlenir (Gemini ile okuma denenir).
  const spa = await fetchWebPage('https://cevirist.com/', fakeSite({ '/': SPA_SHELL }).fetcher)
  assert.equal(spa.thin, true)
  assert.match(spa.text, /canlı çeviri/)

  // Hiç metin yoksa anlaşılır hata; bot doğrulama sayfası "blocked".
  await assert.rejects(fetchWebPage('https://bos.com/', fakeSite({ '/': '<div id="root"></div>' }).fetcher), (e: WebFetchError) => e.code === 'no_text')
  await assert.rejects(
    fetchWebPage('https://korumali.com/', fakeSite({ '/': '<title>Just a moment...</title><p>Checking your browser before accessing</p>' }).fetcher),
    (e: WebFetchError) => e.code === 'blocked',
  )
})
