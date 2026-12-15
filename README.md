This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.

## Video podcast

`/video-podcast` iki HeyGen stüdyo avatarıyla bir Türkçe senaryoyu yatay 1080p videoya dönüştürür. Üretim için sunucuda `HEYGEN_API_KEY`, mevcut oturum ayarları ve `VIDEO_PODCAST_DATABASE_URL` gerekir. Mevcut uygulama PostgreSQL’i kullanılacaksa `DATABASE_URL` da desteklenir. Anahtarı yalnızca sunucunun ortam değişkenlerine ekleyin. İş kayıtları mevcut PostgreSQL şemasıyla otomatik oluşturulur. İsteğe bağlı `VIDEO_PODCAST_DAILY_JOBS` ve `VIDEO_PODCAST_DAILY_JOBS_PER_USER` değişkenleri son 24 saatteki üretim üst sınırını değiştirir (varsayılan 6 ve 2).

Gemini ile hazırlanmış podcast sonuç ekranından videoya geçildiğinde mevcut ses kaydı konuşma sırasına göre bölünür ve HeyGen Studio sahnelerinde kullanılır. Stüdyo doğrudan açılırsa HeyGen girilen senaryoyu Türkçe olarak seslendirir. Üretim kapalıyken örnek video ve avatar kataloğu kullanılabilir.

Avatar kataloğu, başlangıçta HeyGen’in herkese açık avatar ve pozlarından bir seçki gösterir. Sunucudaki HeyGen anahtarı ve oturum anahtarı tanımlandığında herkese açık avatarlar ve pozları sayfalı olarak HeyGen’den alınır.

## Web sitesinden podcast (site taraması)

"Web Sayfası" sekmesi ve Podcastler sayfası adresi sunucuda okur (`/api/web-content`, `src/server/web-fetch.ts`):

- Girilen sayfa bir sitenin ana sayfasıysa ya da metni azsa aynı sitedeki en fazla 6 içerik sayfası daha (hakkında, özellikler, fiyatlar, blog…) okunur ve metinler birleştirilir. Giriş, sepet ve yasal metin sayfaları atlanır.
- İçeriğini JavaScript ile yükleyen (düz HTML'inde metin olmayan) sayfalarda önce meta açıklamaları kullanılır; `GEMINI_API_KEY` tanımlıysa sayfa Gemini'nin URL bağlamı aracıyla okunur.
- Erişimi reddeden siteler (HTTP 401/403/429, bot doğrulaması) zorlanmaz; kullanıcıya metni "Metin Gir" sekmesine yapıştırması söylenir.
- Yapay zekâ ya da seslendirme hata verirse neden sayfada gösterilir; seslendirme, geçici hatalarda ve dakikalık istek sınırında (≤30 sn bekleme) kendiliğinden yeniden dener.

## Bölümlerim ve bölüm içi anlamsal arama

Sonuç ekranındaki **Bölümlerime kaydet** düğmesi bölümü (senaryo, zaman damgalı konuşmalar ve ses kaydı) kullanıcının hesabına kaydeder. `/bolumlerim` sayfasında “Hangi bölümde ne konuşuldu?” araması yapılır; sonuçlar bölüm adı, zaman damgası ve oynatıcıyı o saniyeden açan bağlantıyla (`/bolumlerim/<id>?t=45.3`) gelir. Bölüm sayfasında metin zaman damgalarıyla listelenir ve **Benzer bölümler** gösterilir.

- Vektörler Gemini Embedding 2 ile merkezi ağ geçidinden üretilir: `EMBEDDING_BASE_URL`, `EMBEDDING_API_KEY`, `EMBEDDING_MODEL`, `EMBEDDING_DIM` (yalnız sunucuda). **`EMBEDDING_API_KEY` yoksa özellik tamamen kapalıdır**, menü öğesi ve kaydet kartı görünmez, uygulama eskisi gibi çalışır.
- Veritabanı: `VIDEO_PODCAST_DATABASE_URL` (yoksa `DATABASE_URL`). Yeni tablolar açılışta kurulur: `podcast_episodes`, `podcast_episode_audio` (ses 4 MB'lık parçalar), `semantic_embeddings`. pgvector yoksa `real[]` + uygulama içi kosinüs kullanılır.
- Gemini seslendirmesinde zaman damgaları konuşmacı geçişlerinde kesindir (sunucunun döndürdüğü bayt uzunluklarından); diğer seslendirmelerde konuşma uzunluğuna göre tahmin edilir.
- Açılıştan 30 sn sonra ve saatte bir eksik vektörler tamamlanır. Durum: `GET /api/semantic/status`.
- İsteğe bağlı: `PODCAST_ARCHIVE_ENABLED=true` arşivi anahtar olmadan da açar (arama kelimeye göre çalışır), `PODCAST_ARCHIVE_MAX_AUDIO_MB` (100), `PODCAST_ARCHIVE_MAX_EPISODES` (kullanıcı başına 200), `SEMANTIC_MIN_SCORE` (0,63), `SEMANTIC_GAP` (0,08), `SEMANTIC_SIMILAR_MIN` (0,70), `EMBEDDING_BACKFILL_LIMIT` (5000).
- Testler: `npm test` (pglite ile; `EMBEDDING_API_KEY` tanımlıysa gerçek embedding duman testi de çalışır).
