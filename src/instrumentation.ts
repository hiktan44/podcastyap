// Next.js açılış kancası. Yalnız Node sunucusunda, bölüm içi anlamsal aramanın arka plan işçisini kurar.
// Anahtar yoksa hiçbir şey yapmaz; hata olsa bile uygulamanın açılışını engellemez.

export async function register() {
  if (process.env.NEXT_RUNTIME !== 'nodejs') return
  try {
    const { startSemanticWorker } = await import('@/server/semantic/runtime')
    startSemanticWorker()
  } catch (error) {
    console.warn('[semantic] işçi başlatılamadı:', error instanceof Error ? error.message : error)
  }
}
