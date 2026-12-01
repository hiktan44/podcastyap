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
