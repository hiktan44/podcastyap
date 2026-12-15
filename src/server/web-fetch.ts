// SUNUCU TARAFI: Kullanıcının verdiği web sayfasını çekip okunabilir metne çevirir.
// Önceden tarayıcı herkese açık bir CORS vekiline (allorigins) gidiyordu; vekil yanıt vermeyince sayfa
// yerine uydurma bir metin podcast'e dönüşüyordu.
//
// SSRF koruması: yalnız http/https ve varsayılan portlar; alan adı bağlantı anında çözülür ve özel/ayrılmış
// bir adrese çıkıyorsa bağlantı kurulmaz (aynı çözümleme bağlantıda kullanıldığı için DNS rebinding işe
// yaramaz); her yönlendirme aynı denetimden geçer; boyut (açılmış hali dahil) ve süre sınırlıdır.

import { lookup as dnsLookup, type LookupAddress } from 'node:dns';
import http from 'node:http';
import https from 'node:https';
import { BlockList, isIP } from 'node:net';
import zlib from 'node:zlib';
import type { Readable } from 'node:stream';
import { normalizeWebUrl } from '@/lib/web-url';

if (typeof window !== 'undefined') {
  throw new Error('src/server/web-fetch.ts yalnız sunucuda çalışır; istemci kodundan import etmeyin.');
}

const MAX_BYTES = 3 * 1024 * 1024;
const TIMEOUT_MS = 12_000;
const MAX_REDIRECTS = 5;
const MAX_TEXT_CHARS = 60_000;
const MIN_TEXT_CHARS = 200;

// Site taraması: girilen sayfa bir sitenin ana sayfasıysa ya da metni azsa aynı sitedeki birkaç
// sayfa daha (hakkında, özellikler, fiyatlar, blog…) okunur ve metinler birleştirilir.
const THIN_TEXT_CHARS = 3_000;
// Ana sayfası bu kadar metin içermeyen sitelerde ek sayfalar da okunur.
const ROOT_RICH_CHARS = 15_000;
// Tek sayfadan bundan az metin çıktıysa sayfa "ince" sayılır (çağıran, Gemini ile okumayı dener).
const THIN_PAGE_CHARS = 1_500;
const MAX_EXTRA_PAGES = 6;
const EXTRA_PAGES_BUDGET_MS = 15_000;
const EXTRA_PAGE_MAX_CHARS = 12_000;

export type WebFetchErrorCode = 'no_text' | 'blocked' | 'not_found' | 'other';

export class WebFetchError extends Error {
  readonly code: WebFetchErrorCode;
  constructor(message: string, code: WebFetchErrorCode = 'other') {
    super(message);
    this.name = 'WebFetchError';
    this.code = code;
  }
}

export const NO_TEXT_ERROR = 'Sayfada okunabilir metin bulunamadı. İçeriği sonradan yükleyen bir site olabilir; metni kopyalayıp "Metin Gir" sekmesine yapıştır.';

const blocked = new BlockList();
for (const [net, prefix] of [
  ['0.0.0.0', 8], ['10.0.0.0', 8], ['100.64.0.0', 10], ['127.0.0.0', 8], ['169.254.0.0', 16], ['172.16.0.0', 12],
  ['192.0.0.0', 24], ['192.0.2.0', 24], ['192.88.99.0', 24], ['192.168.0.0', 16], ['198.18.0.0', 15],
  ['198.51.100.0', 24], ['203.0.113.0', 24], ['224.0.0.0', 4], ['240.0.0.0', 4],
] as const) blocked.addSubnet(net, prefix, 'ipv4');
for (const [net, prefix] of [
  ['::', 128], ['::1', 128], ['fc00::', 7], ['fe80::', 10], ['fec0::', 10], ['ff00::', 8], ['2001:db8::', 32],
  ['2001::', 32], ['2002::', 16], ['64:ff9b::', 96], ['64:ff9b:1::', 48], ['100::', 64],
] as const) blocked.addSubnet(net, prefix, 'ipv6');

export function isBlockedAddress(address: string): boolean {
  const family = isIP(address);
  if (family === 4) return blocked.check(address, 'ipv4');
  if (family === 6) {
    const mapped = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/i.exec(address);
    if (mapped) return blocked.check(mapped[1], 'ipv4');
    return blocked.check(address, 'ipv6');
  }
  return true;
}

type LookupCallback = (err: NodeJS.ErrnoException | null, address: string | LookupAddress[], family?: number) => void;

/** http(s).request için DNS çözümleyici: özel/ayrılmış adrese çıkan alan adına bağlanılmaz. */
function safeLookup(hostname: string, options: { all?: boolean }, callback: LookupCallback): void {
  dnsLookup(hostname, { all: true, verbatim: true }, (error, addresses) => {
    if (error) return callback(error, []);
    if (addresses.length === 0 || addresses.some((a) => isBlockedAddress(a.address))) {
      const err: NodeJS.ErrnoException = new Error('Bu adrese erişime izin verilmiyor.');
      err.code = 'EBLOCKED';
      return callback(err, []);
    }
    // IPv6 çıkışı olmayan sunucularda (çoğu kapsayıcı) ilk adres IPv6 ise bağlantı kurulamaz: IPv4 öne alınır.
    const ordered = [...addresses].sort((a, b) => a.family - b.family);
    if (options.all) callback(null, ordered);
    else callback(null, ordered[0].address, ordered[0].family);
  });
}

interface RawPage {
  url: string;
  contentType: string;
  body: Buffer;
}

function requestOnce(target: URL, deadline: number): Promise<{ status: number; location?: string; contentType: string; body?: Buffer }> {
  return new Promise((resolve, reject) => {
    const client = target.protocol === 'https:' ? https : http;
    const req = client.request(target, {
      method: 'GET',
      lookup: safeLookup as unknown as http.RequestOptions['lookup'],
      headers: {
        'user-agent': 'Mozilla/5.0 (compatible; PODCASTYAP/1.0; +https://podcastyap.com)',
        accept: 'text/html,application/xhtml+xml,text/plain;q=0.9,*/*;q=0.1',
        'accept-language': 'tr,en;q=0.8',
        'accept-encoding': 'gzip, deflate, br',
      },
      timeout: Math.max(1, deadline - Date.now()),
    });
    req.on('timeout', () => req.destroy(new WebFetchError('Sayfa zamanında yanıt vermedi.')));
    req.on('error', (error: NodeJS.ErrnoException) => {
      if (error instanceof WebFetchError) return reject(error);
      if (error.code === 'EBLOCKED') return reject(new WebFetchError('Bu adrese erişime izin verilmiyor.'));
      if (error.code === 'ENOTFOUND' || error.code === 'EAI_AGAIN') return reject(new WebFetchError('Bu alan adı bulunamadı. Adresi kontrol et.'));
      reject(new WebFetchError('Sayfaya bağlanılamadı.'));
    });
    req.on('response', (res) => {
      const status = res.statusCode ?? 0;
      const contentType = String(res.headers['content-type'] ?? '');
      if (status >= 300 && status < 400 && res.headers.location) {
        res.resume();
        return resolve({ status, location: String(res.headers.location), contentType });
      }
      if (status < 200 || status >= 300) {
        res.resume();
        if (status === 401 || status === 403 || status === 429 || status === 451) {
          return reject(new WebFetchError(`Bu site otomatik okumaya izin vermiyor (HTTP ${status}). Sayfadaki metni kopyalayıp "Metin Gir" sekmesine yapıştır.`, 'blocked'));
        }
        if (status === 404 || status === 410) {
          return reject(new WebFetchError('Bu adreste bir sayfa bulunamadı (HTTP 404). Adresi kontrol et.', 'not_found'));
        }
        return reject(new WebFetchError(`Sayfa açılamadı (HTTP ${status}). Biraz sonra tekrar dene.`));
      }
      if (contentType && !/text\/html|application\/xhtml\+xml|text\/plain/i.test(contentType)) {
        res.resume();
        return reject(new WebFetchError('Bu adres bir web sayfası değil (ör. PDF ya da görsel). PDF için "Dosya Yükle" sekmesini kullan.'));
      }
      let stream: Readable = res;
      const encoding = String(res.headers['content-encoding'] ?? '').toLowerCase();
      if (encoding === 'gzip' || encoding === 'x-gzip') stream = res.pipe(zlib.createGunzip());
      else if (encoding === 'deflate') stream = res.pipe(zlib.createInflate());
      else if (encoding === 'br') stream = res.pipe(zlib.createBrotliDecompress());

      const chunks: Buffer[] = [];
      let size = 0;
      stream.on('data', (chunk: Buffer) => {
        size += chunk.length;
        if (size > MAX_BYTES) {
          req.destroy(new WebFetchError('Sayfa çok büyük.'));
          return;
        }
        chunks.push(chunk);
      });
      stream.on('end', () => resolve({ status, contentType, body: Buffer.concat(chunks) }));
      stream.on('error', () => reject(new WebFetchError('Sayfa içeriği okunamadı.')));
    });
    req.end();
  });
}

async function fetchRaw(input: string, timeoutMs = TIMEOUT_MS): Promise<RawPage> {
  const deadline = Date.now() + timeoutMs;
  let current = normalizeWebUrl(input);
  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    if (!current) throw new WebFetchError('Geçerli bir web adresi gir.');
    const target = new URL(current);
    if (target.port && target.port !== '80' && target.port !== '443') {
      throw new WebFetchError('Yalnız standart web portlarına (80, 443) izin veriliyor.');
    }
    const result = await requestOnce(target, deadline);
    if (result.location) {
      current = normalizeWebUrl(new URL(result.location, target).toString());
      continue;
    }
    return { url: target.toString(), contentType: result.contentType, body: result.body ?? Buffer.alloc(0) };
  }
  throw new WebFetchError('Sayfa çok fazla yönlendirme yapıyor.');
}

function decodeBody(body: Buffer, contentType: string): string {
  const headerCharset = /charset=["']?([\w-]+)/i.exec(contentType)?.[1];
  const head = body.subarray(0, 4096).toString('latin1');
  const metaCharset = /<meta[^>]+charset=["']?([\w-]+)/i.exec(head)?.[1];
  for (const label of [headerCharset, metaCharset, 'utf-8']) {
    if (!label) continue;
    try {
      return new TextDecoder(label.toLowerCase()).decode(body);
    } catch {
      // Bilinmeyen karakter kümesi: sonrakini dene.
    }
  }
  return body.toString('utf8');
}

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', ndash: '–', mdash: '—', hellip: '…', rsquo: '’', lsquo: '‘', rdquo: '”', ldquo: '“', laquo: '«', raquo: '»', copy: '©' };

function decodeEntities(text: string): string {
  return text.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (match, code: string) => {
    if (code[0] === '#') {
      const n = code[1].toLowerCase() === 'x' ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10);
      return Number.isFinite(n) && n > 0 && n < 0x110000 ? String.fromCodePoint(n) : '';
    }
    return ENTITIES[code.toLowerCase()] ?? match;
  });
}

/** HTML'den başlık ve okunabilir metni çıkarır (betik, stil, menü, alt bilgi atılır; varsa <article>/<main> tercih edilir). */
export function htmlToText(html: string): { title: string; text: string } {
  const title = decodeEntities(
    /<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']+)/i.exec(html)?.[1] ??
    /<title[^>]*>([\s\S]*?)<\/title>/i.exec(html)?.[1] ?? '',
  ).replace(/\s+/g, ' ').trim();

  let doc = html
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<(script|style|noscript|svg|template|iframe|head|nav|footer|aside|form|button|select)\b[\s\S]*?<\/\1>/gi, ' ');
  const pick = (tag: string) => {
    const parts = [...doc.matchAll(new RegExp(`<${tag}\\b[^>]*>([\\s\\S]*?)<\\/${tag}>`, 'gi'))].map((m) => m[1]);
    return parts.join('\n');
  };
  const article = pick('article');
  const main = pick('main');
  if (article.replace(/<[^>]+>/g, '').trim().length > 500) doc = article;
  else if (main.replace(/<[^>]+>/g, '').trim().length > 500) doc = main;

  const text = decodeEntities(
    doc
      .replace(/<(br|hr)\b[^>]*>/gi, '\n')
      .replace(/<\/(p|div|li|h[1-6]|tr|section|article|blockquote|pre|header|main|dd|dt|figcaption)>/gi, '\n')
      .replace(/<[^>]+>/g, ' '),
  )
    .split('\n')
    .map((line) => line.replace(/[ \t ]+/g, ' ').trim())
    .filter((line) => line.length > 1)
    .join('\n')
    .replace(/\n{3,}/g, '\n\n');

  return { title, text };
}

/** Gövdede metin yoksa kullanılacak yedek: meta açıklamaları, JSON-LD ve <noscript> içeriği. */
export function extractMetaText(html: string): string {
  const parts: string[] = [];
  const add = (value: string | undefined) => {
    const clean = decodeEntities(value ?? '').replace(/\s+/g, ' ').trim();
    if (clean.length > 20 && !parts.includes(clean)) parts.push(clean);
  };
  for (const m of html.matchAll(/<meta\b[^>]*>/gi)) {
    const tag = m[0];
    const name = /(?:name|property)=["']([^"']+)["']/i.exec(tag)?.[1]?.toLowerCase();
    if (name === 'description' || name === 'og:description' || name === 'twitter:description') {
      add(/content=["']([^"']*)["']/i.exec(tag)?.[1]);
    }
  }
  for (const m of html.matchAll(/<script\b[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)) {
    try {
      const walk = (node: unknown, depth: number) => {
        if (!node || typeof node !== 'object' || depth > 6) return;
        if (Array.isArray(node)) return node.forEach((item) => walk(item, depth + 1));
        for (const [key, value] of Object.entries(node as Record<string, unknown>)) {
          if (typeof value === 'string') {
            if (['description', 'articleBody', 'headline', 'text', 'abstract', 'slogan'].includes(key)) add(value);
          } else walk(value, depth + 1);
        }
      };
      walk(JSON.parse(m[1]), 0);
    } catch {
      // Bozuk JSON-LD: atla.
    }
  }
  for (const m of html.matchAll(/<noscript\b[^>]*>([\s\S]*?)<\/noscript>/gi)) {
    add(m[1].replace(/<[^>]+>/g, ' '));
  }
  return parts.join('\n');
}

const JS_SHELL_RE = /javascript (is|is not|isn't) (available|enabled|supported|required)|enable javascript|javascript'?i etkinleştir|javascript(’|')?i açın|you need to enable javascript|requires javascript|please turn on javascript/i;
// Bot doğrulama sayfalarının kendine özgü ifadeleri. "captcha" ya da "access denied" gibi tek kelimeler
// gerçek içerikte de geçebilir (ör. reCAPTCHA bilgilendirmesi, CAPTCHA'yı anlatan kısa bir yazı); bunlar
// yalnız sayfa başlığında geçerse doğrulama sayfası sayılır.
const CHALLENGE_RE = /attention required|just a moment\.\.\.|checking your browser|verify(ing)? (that )?you are (a )?human|are you a robot|erişim engellendi/i;
const CHALLENGE_TITLE_RE = /access denied|captcha|robot check|security check|unusual traffic|güvenlik doğrulaması/i;

/** Metin, gerçek içerik yerine "JavaScript'i aç" ya da bot doğrulama sayfası mı. */
export function classifyPlaceholder(title: string, text: string): 'js' | 'challenge' | null {
  if (text.length > 2_500) return null;
  if (CHALLENGE_TITLE_RE.test(title) || CHALLENGE_RE.test(`${title}\n${text}`)) return 'challenge';
  if (JS_SHELL_RE.test(`${title}\n${text}`)) return 'js';
  return null;
}

const SKIP_PATH_RE = /(^|\/)(login|giris|giriş|kayit|kayıt|signup|sign-up|signin|register|uye|uyelik|sepet|cart|checkout|odeme|account|hesap|hesabim|admin|panel|dashboard|wp-admin|wp-json|feed|rss|cdn-cgi|api|tos)(\/|$)|gizlilik|privacy|kvkk|cerez|cookie|kosul|terms|sozlesme|politika|policy|legal|veri-isleme|aydinlatma|bildirim-tercih|kunye|reklam|\.(pdf|jpe?g|png|gif|webp|svg|zip|xml|json|css|js|mp3|mp4|ico)$/i;
const PATH_SCORES: Array<[RegExp, number]> = [
  [/hakkimizda|hakkinda|about|kurumsal|biz-kimiz|who-we-are/i, 10],
  [/ozellik|features|urun|product|hizmet|service|cozum|solution|nasil-calisir|how-it-works/i, 9],
  [/fiyat|pricing|paket|plan|ucret/i, 8],
  [/sss|faq|yardim|help|destek/i, 7],
  [/blog|haber|news|makale|article|rehber|guide/i, 5],
  [/iletisim|contact/i, 3],
];

const sameSite = (a: string, b: string) => a.replace(/^www\./i, '') === b.replace(/^www\./i, '');

/** Sayfadaki aynı siteye ait bağlantılardan içerik açısından en değerli olanları seçer. */
export function pickSiteLinks(html: string, pageUrl: string, limit = MAX_EXTRA_PAGES): string[] {
  const base = new URL(pageUrl);
  // Anahtar: sondaki eğik çizgiden bağımsız adres (tekrarları ayıklar). İstek ise bağlantının kendi
  // adresine yapılır: bazı siteler "/ozellikler/" sunar ama "/ozellikler" için 404 döner.
  const scored = new Map<string, { score: number; url: string }>();
  for (const m of html.matchAll(/<a\b[^>]*\bhref=["']([^"'#]+)["']/gi)) {
    let target: URL;
    try {
      target = new URL(decodeEntities(m[1].trim()), base);
    } catch {
      continue;
    }
    if (target.protocol !== 'https:' && target.protocol !== 'http:') continue;
    if (!sameSite(target.hostname, base.hostname) || target.search) continue;
    const path = target.pathname.replace(/\/+$/, '') || '/';
    if (path === '/' || path === (base.pathname.replace(/\/+$/, '') || '/')) continue;
    const depth = path.split('/').length - 1;
    if (depth > 3 || SKIP_PATH_RE.test(path)) continue;
    target.hash = '';
    const key = `${target.protocol}//${target.host}${path}`;
    const score = (PATH_SCORES.find(([re]) => re.test(path))?.[1] ?? 1) - depth * 0.5;
    if (score > (scored.get(key)?.score ?? -Infinity)) scored.set(key, { score, url: target.toString() });
  }
  return [...scored.values()].sort((a, b) => b.score - a.score).slice(0, limit).map((entry) => entry.url);
}

export interface WebPage {
  url: string;
  title: string;
  text: string;
  /** Okunan sayfa sayısı (ana sayfa + aynı siteden ek sayfalar). */
  pages: number;
  /** Tek sayfadan çok az metin çıktı (çoğunlukla içeriğini JavaScript ile yükleyen site). */
  thin?: boolean;
}

export interface ParsedPage {
  url: string;
  title: string;
  text: string;
  html: string;
}

export type PageFetcher = (url: string, timeoutMs?: number) => Promise<ParsedPage>;

async function fetchParsed(input: string, timeoutMs?: number): Promise<ParsedPage> {
  const raw = await fetchRaw(input, timeoutMs);
  const decoded = decodeBody(raw.body, raw.contentType);
  if (/text\/plain/i.test(raw.contentType)) {
    return { url: raw.url, title: '', text: decoded.trim(), html: '' };
  }
  const { title, text } = htmlToText(decoded);
  return { url: raw.url, title, text, html: decoded };
}

/** Aynı siteden ek sayfaları okur; ana sayfada geçen (menü, alt bilgi gibi) satırları tekrar etmez. */
async function readExtraPages(main: ParsedPage, budgetMs: number, fetchPage: PageFetcher): Promise<Array<{ title: string; text: string }>> {
  const links = pickSiteLinks(main.html, main.url);
  if (links.length === 0) return [];
  const seen = new Set(main.text.split('\n'));
  const settled = await Promise.allSettled(links.map((link) => fetchPage(link, budgetMs)));
  const extras: Array<{ title: string; text: string }> = [];
  for (const result of settled) {
    if (result.status !== 'fulfilled') continue;
    const page = result.value;
    if (classifyPlaceholder(page.title, page.text)) continue;
    const fresh = page.text.split('\n').filter((line) => {
      if (seen.has(line)) return false;
      seen.add(line);
      return true;
    });
    const text = fresh.join('\n').slice(0, EXTRA_PAGE_MAX_CHARS);
    // Sitelerin çoğunda her sayfanın başlığı aynıdır; o zaman bölüm başlığı olarak adres yolu kullanılır.
    const title = page.title && page.title !== main.title ? page.title : decodeURIComponent(new URL(page.url).pathname).replace(/^\/|\/$/g, '');
    if (text.length >= MIN_TEXT_CHARS) extras.push({ title, text });
  }
  return extras;
}

/**
 * Sayfayı (gerekirse aynı siteden ek sayfaları) okur. `fetchPage` yalnız testlerde değiştirilir;
 * varsayılanı SSRF korumalı gerçek ağ isteğidir.
 */
export async function fetchWebPage(input: string, fetchPage: PageFetcher = fetchParsed): Promise<WebPage> {
  const main = await fetchPage(input);

  const placeholder = classifyPlaceholder(main.title, main.text);
  if (placeholder === 'challenge') {
    throw new WebFetchError('Bu site otomatik okumaya izin vermiyor (bot doğrulaması istiyor). Sayfadaki metni kopyalayıp "Metin Gir" sekmesine yapıştır.', 'blocked');
  }

  let text = placeholder === 'js' ? '' : main.text;
  if (text.length < THIN_TEXT_CHARS && main.html) {
    // Gövdesi boş/az olan sayfalarda (ör. tek sayfalık uygulamalar) meta açıklamaları da ekle.
    const meta = extractMetaText(main.html);
    if (meta && !text.includes(meta.slice(0, 80))) text = [text, meta].filter(Boolean).join('\n');
  }

  let pages = 1;
  const isRoot = new URL(main.url).pathname.replace(/\/+$/, '') === '';
  if (main.html && (text.length < THIN_TEXT_CHARS || (isRoot && text.length < ROOT_RICH_CHARS))) {
    const extras = await readExtraPages(main, EXTRA_PAGES_BUDGET_MS, fetchPage).catch(() => []);
    for (const extra of extras) {
      text += `\n\n## ${extra.title || 'Ek sayfa'}\n${extra.text}`;
      pages++;
    }
  }

  if (text.length < MIN_TEXT_CHARS) {
    throw new WebFetchError(NO_TEXT_ERROR, 'no_text');
  }
  return {
    url: main.url,
    title: main.title,
    text: text.slice(0, MAX_TEXT_CHARS),
    pages,
    ...(pages === 1 && text.length < THIN_PAGE_CHARS && { thin: true }),
  };
}
