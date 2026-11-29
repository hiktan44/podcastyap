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
const TIMEOUT_MS = 10_000;
const MAX_REDIRECTS = 5;
const MAX_TEXT_CHARS = 60_000;
const MIN_TEXT_CHARS = 200;

export class WebFetchError extends Error {}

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
    if (options.all) callback(null, addresses);
    else callback(null, addresses[0].address, addresses[0].family);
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
        return reject(new WebFetchError(`Sayfa açılamadı (HTTP ${status}).`));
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

async function fetchRaw(input: string): Promise<RawPage> {
  const deadline = Date.now() + TIMEOUT_MS;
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

export interface WebPage {
  url: string;
  title: string;
  text: string;
}

export async function fetchWebPage(input: string): Promise<WebPage> {
  const raw = await fetchRaw(input);
  const decoded = decodeBody(raw.body, raw.contentType);
  const { title, text } = /text\/plain/i.test(raw.contentType) ? { title: '', text: decoded.trim() } : htmlToText(decoded);
  if (text.length < MIN_TEXT_CHARS) {
    throw new WebFetchError('Sayfada okunabilir metin bulunamadı. İçeriği sonradan yükleyen bir site olabilir; metni kopyalayıp "Metin Gir" sekmesine yapıştır.');
  }
  return { url: raw.url, title, text: text.slice(0, MAX_TEXT_CHARS) };
}
