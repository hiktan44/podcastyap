// Kullanıcının yazdığı web adresini tamamlar ve doğrular (istemci ve sunucu ortak).
// "postaist.com", "www.postaist.com", "//postaist.com" ya da "postaist.com/blog" yazılabilir;
// şema yoksa https:// eklenir. "www." eklenmez: alan adının www'siz hali farklı bir siteye
// gidebilir; siteler gerekirse kendisi yönlendirir.

export const WEB_URL_ERROR = 'Geçerli bir web adresi gir (ör. postaist.com ya da https://postaist.com/blog).'

/** Tamamlanmış adresi döner; geçersizse null. */
export function normalizeWebUrl(input: string): string | null {
  let value = input.trim().replace(/^<|>$/g, '')
  if (!value || /\s/.test(value)) return null

  if (value.startsWith('//')) {
    value = `https:${value}`
  } else if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(value)) {
    // "http:postaist.com" gibi eksik yazımları da düzelt.
    value = `https://${value.replace(/^https?:/i, '')}`
  }

  let url: URL
  try {
    url = new URL(value)
  } catch {
    return null
  }

  if (url.protocol !== 'https:' && url.protocol !== 'http:') return null
  if (url.username || url.password) return null

  // URL ayrıştırıcısı Türkçe karakterli alan adlarını punycode'a (xn--…) çevirir; burada yalnız ASCII kalır.
  // En az bir nokta ve harfle başlayan bir üst alan adı (ör. .com, .com.tr) gerekir; çıplak IP ve
  // "localhost" kabul edilmez.
  const host = url.hostname.toLowerCase().replace(/\.$/, '')
  if (!/^(?=.{1,253}$)([a-z0-9-]{1,63}\.)+[a-z][a-z0-9-]{1,62}$/.test(host)) {
    return null
  }

  url.hash = ''
  return url.toString()
}
