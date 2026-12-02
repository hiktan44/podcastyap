// Anahtar yokken: yeni uçlar 503/kapalı döner, uygulama çökmez.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { NextRequest } from 'next/server'

delete process.env.EMBEDDING_API_KEY
delete process.env.PODCAST_ARCHIVE_ENABLED

test('anahtar yokken arama ucu 503 ve Türkçe ileti döner', async () => {
  const { POST } = await import('@/app/api/semantic/search/route')
  const res = await POST(new NextRequest('http://localhost/api/semantic/search', {
    method: 'POST', body: JSON.stringify({ query: 'faiz' }), headers: { 'Content-Type': 'application/json' },
  }))
  assert.equal(res.status, 503)
  assert.equal((await res.json()).error, 'Akıllı arama henüz etkin değil.')
})

test('anahtar yokken arşiv kapalı: durum uçları kapalı bildirir, bölüm uçları 503', async () => {
  const status = await (await import('@/app/api/episodes/status/route')).GET(new NextRequest('http://localhost/api/episodes/status'))
  assert.deepEqual(await status.json(), { archive: false, semantic: false, signedIn: false })
  const semantic = await (await import('@/app/api/semantic/status/route')).GET()
  assert.equal((await semantic.json()).enabled, false)
  const list = await (await import('@/app/api/episodes/route')).GET(new NextRequest('http://localhost/api/episodes'))
  assert.equal(list.status, 503)
  const similar = await (await import('@/app/api/semantic/similar/[id]/route')).GET(
    new NextRequest('http://localhost/api/semantic/similar/x'), { params: Promise.resolve({ id: 'x' }) })
  assert.equal(similar.status, 503)
})

test('anahtar varken giriş yapmamış kullanıcı 401 alır, boş sorgu 400 değil önce kimlik', async () => {
  process.env.EMBEDDING_API_KEY = 'test'
  process.env.VIDEO_PODCAST_DATABASE_URL = 'postgres://kullanici@127.0.0.1:1/yok'
  process.env.SESSION_SECRET = 'x'.repeat(40)
  process.env.GOOGLE_CLIENT_ID = 'test'
  try {
    const { POST } = await import('@/app/api/semantic/search/route')
    const res = await POST(new NextRequest('http://localhost/api/semantic/search', { method: 'POST', body: '{}' }))
    assert.equal(res.status, 401)
  } finally {
    delete process.env.EMBEDDING_API_KEY
    delete process.env.VIDEO_PODCAST_DATABASE_URL
  }
})

test('açılış kancası anahtar yokken sessizce hiçbir şey yapmaz', async () => {
  const { register } = await import('@/instrumentation')
  process.env.NEXT_RUNTIME = 'nodejs'
  await register()
})
