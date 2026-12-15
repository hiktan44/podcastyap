import { NextRequest } from 'next/server';
import { normalizeWebUrl, WEB_URL_ERROR } from '@/lib/web-url';
import { clientIp, isSameOrigin, json, rateLimitedResponse, readJsonBody, takeAll } from '@/server/guard';
import { webFetchLimiter } from '@/server/rate-limits';
import { getSessionUser, isAuthConfigured } from '@/server/session';
import { isGeminiConfigured, readWebPageWithGemini } from '@/server/gemini';
import { fetchWebPage, WebFetchError, type WebPage } from '@/server/web-fetch';

// Kullanıcının verdiği web sayfasının okunabilir metnini döner (podcast diyaloğuna dönüştürülmek üzere).
// Sayfayı sunucu çeker; iç ağ adresleri engellenir (bkz. src/server/web-fetch.ts).

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  if (!isSameOrigin(req)) {
    return json({ error: 'İzin verilmeyen kaynak.' }, 403);
  }
  if (isAuthConfigured() && !getSessionUser(req)) {
    return json({ error: 'Bu işlem için giriş yapmalısınız.', loginRequired: true }, 401);
  }
  if (!takeAll(clientIp(req), [[webFetchLimiter, 1]])) {
    return rateLimitedResponse(600);
  }
  const read = await readJsonBody(req, 4 * 1024);
  if (!read.ok) {
    return read.response;
  }
  const input = (read.body as { url?: unknown } | null)?.url;
  const url = typeof input === 'string' ? normalizeWebUrl(input) : null;
  if (!url) {
    return json({ error: WEB_URL_ERROR }, 400);
  }

  let page: WebPage | null = null;
  let failure: WebFetchError | null = null;
  try {
    page = await fetchWebPage(url);
  } catch (error) {
    if (!(error instanceof WebFetchError)) {
      console.error('[api/web-content] hata:', error);
      return json({ error: 'Sayfa şu an alınamadı.' }, 502);
    }
    failure = error;
  }

  // Düz HTML'inde metin olmayan (içeriğini JavaScript ile yükleyen) sayfalar: Gemini'nin URL okuma aracı denenir.
  // Erişimi reddeden (401/403, bot doğrulaması) sitelerde denenmez; sitenin kararına uyulur.
  if ((page?.thin || failure?.code === 'no_text') && isGeminiConfigured()) {
    const text = await readWebPageWithGemini(url);
    // Yalnız elimizdekinden daha fazla içerik getirdiyse kullanılır.
    if (text && text.length > (page?.text.length ?? 0)) {
      return json({ url, title: page?.title ?? '', text: text.slice(0, 60_000), pages: 1, source: 'gemini' });
    }
  }

  if (page) {
    return json(page);
  }
  return json({ error: failure?.message ?? 'Sayfa şu an alınamadı.', code: failure?.code }, 422);
}
