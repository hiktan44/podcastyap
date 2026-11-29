// SUNUCU TARAFI: Uçların paylaştığı hız sınırlayıcılar (saatlik, bellek içi, sunucu örneği başına).
// Sağlayıcı panelindeki aylık harcama/kredi limiti bunların üstündeki son güvencedir.

import { envNumber, RateLimiter } from './guard';

if (typeof window !== 'undefined') {
  throw new Error('src/server/rate-limits.ts yalnız sunucuda çalışır; istemci kodundan import etmeyin.');
}

/** Podcast diyaloğu üretimi: tüm metin modelleri için ortak (istek sayısı). */
export const dialogLimiter = new RateLimiter(
  envNumber(process.env.PODCAST_RATE_LIMIT_PER_IP, 10),
  envNumber(process.env.PODCAST_RATE_LIMIT_GLOBAL, 200),
);

/** Seslendirme: istek sayısı. Bir podcast metni parçalara bölünerek birden çok istekle seslendirilir. */
export const ttsRequestLimiter = new RateLimiter(
  envNumber(process.env.TTS_RATE_LIMIT_PER_IP, 120),
  envNumber(process.env.TTS_RATE_LIMIT_GLOBAL, 1500),
);

/** Seslendirme: karakter kotası. Sağlayıcılar karakter başına ücretlendirir. */
export const ttsCharLimiter = new RateLimiter(
  envNumber(process.env.TTS_CHAR_LIMIT_PER_IP, 50_000),
  envNumber(process.env.TTS_CHAR_LIMIT_GLOBAL, 300_000),
);

/** Giriş, kayıt, doğrulama ve şifre sıfırlama: kaba kuvvet ve e-posta bombardımanına karşı. */
export const authLimiter = new RateLimiter(
  envNumber(process.env.AUTH_RATE_LIMIT_PER_IP, 30),
  envNumber(process.env.AUTH_RATE_LIMIT_GLOBAL, 3000),
);

/** Web sayfası çekme (sunucu başka sitelere istek atar). */
export const webFetchLimiter = new RateLimiter(
  envNumber(process.env.WEB_FETCH_RATE_LIMIT_PER_IP, 30),
  envNumber(process.env.WEB_FETCH_RATE_LIMIT_GLOBAL, 1000),
);

/** Ses listesi ve bağlantı kontrolü gibi ucuz sorgular. */
export const lookupLimiter = new RateLimiter(
  envNumber(process.env.LOOKUP_RATE_LIMIT_PER_IP, 60),
  envNumber(process.env.LOOKUP_RATE_LIMIT_GLOBAL, 1000),
);
