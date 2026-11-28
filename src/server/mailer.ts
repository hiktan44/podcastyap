// SUNUCU TARAFI: İşlemsel e-posta (Postaist, Resend uyumlu API). Anahtar POSTAIST_API_KEY yalnız sunucuda.
// POSTAIST_BASE_URL varsayılanı https://api.postaist.com; gönderen EMAIL_FROM (podcastyap.com Postaist'te
// doğrulanmış olmalı). Bağlantılardaki site adresi APP_URL'dir (istek başlığından alınmaz: başlık sahteciliği).

import { randomUUID } from 'node:crypto';

if (typeof window !== 'undefined') {
  throw new Error('src/server/mailer.ts yalnız sunucuda çalışır; istemci kodundan import etmeyin.');
}

const DEFAULT_BASE_URL = 'https://api.postaist.com';
const DEFAULT_FROM = 'PODCASTYAP <bildirim@podcastyap.com>';
const DEFAULT_APP_URL = 'https://podcastyap.com';
const TIMEOUT_MS = 10_000;

export function isMailConfigured(): boolean {
  return Boolean(process.env.POSTAIST_API_KEY);
}

export function appUrl(path: string): string {
  const base = (process.env.APP_URL || DEFAULT_APP_URL).replace(/\/$/, '');
  return `${base}${path}`;
}

interface Mail {
  to: string;
  subject: string;
  html: string;
  text: string;
}

export async function sendMail({ to, subject, html, text }: Mail): Promise<void> {
  const apiKey = process.env.POSTAIST_API_KEY;
  if (!apiKey) {
    throw new Error('POSTAIST_API_KEY tanımlı değil');
  }
  const baseUrl = (process.env.POSTAIST_BASE_URL || DEFAULT_BASE_URL).replace(/\/$/, '');
  const body = JSON.stringify({ from: process.env.EMAIL_FROM || DEFAULT_FROM, to, subject, html, text });
  // Ağ hatasında bir kez aynı kimlikle tekrar: Postaist ilk isteği aldıysa çift gönderim olmaz.
  const idempotencyKey = randomUUID();

  for (let attempt = 1; attempt <= 2; attempt++) {
    let response: Response;
    try {
      response = await fetch(`${baseUrl}/emails`, {
        method: 'POST',
        headers: {
          authorization: `Bearer ${apiKey}`,
          'content-type': 'application/json',
          'idempotency-key': idempotencyKey,
        },
        body,
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
    } catch (error) {
      if (attempt === 2) throw new Error(`Postaist'e ulaşılamadı: ${String(error)}`);
      continue;
    }
    if (response.ok) return;
    const detail = (await response.text().catch(() => '')).slice(0, 300);
    if (response.status >= 500 && attempt === 1) continue;
    throw new Error(`Postaist gönderim hatası ${response.status}: ${detail}`);
  }
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
}

function layout(title: string, paragraphs: string[], action?: { label: string; url: string }): { html: string; text: string } {
  const html = `<!doctype html><html lang="tr"><body style="margin:0;background:#11151D;font-family:Arial,sans-serif;color:#EDF0F6">
<div style="max-width:520px;margin:0 auto;padding:32px 24px">
<p style="font-weight:bold;letter-spacing:.5px">PODCAST<span style="color:#F4B23E">YAP</span></p>
<h1 style="font-size:22px">${escapeHtml(title)}</h1>
${paragraphs.map((p) => `<p style="line-height:1.6;color:#C3CAD7">${escapeHtml(p)}</p>`).join('\n')}
${action ? `<p style="margin:28px 0"><a href="${escapeHtml(action.url)}" style="background:#F4B23E;color:#11151D;padding:12px 20px;border-radius:6px;text-decoration:none;font-weight:bold">${escapeHtml(action.label)}</a></p>
<p style="font-size:12px;color:#A7B0C3">Düğme çalışmazsa bu adresi tarayıcına yapıştır:<br>${escapeHtml(action.url)}</p>` : ''}
<p style="font-size:12px;color:#A7B0C3;margin-top:32px">Bu e-postayı sen istemediysen yok sayabilirsin.</p>
</div></body></html>`;
  const text = [title, '', ...paragraphs, ...(action ? ['', `${action.label}: ${action.url}`] : []), '', 'Bu e-postayı sen istemediysen yok sayabilirsin.'].join('\n');
  return { html, text };
}

export function verifyEmailMail(name: string, token: string) {
  return {
    subject: 'PODCASTYAP: e-posta adresini doğrula',
    ...layout(`Merhaba ${name}`, ['PODCASTYAP hesabını açmak için e-posta adresini doğrula. Bağlantı 24 saat geçerlidir.'], {
      label: 'E-postamı doğrula',
      url: appUrl(`/eposta-dogrula?token=${encodeURIComponent(token)}`),
    }),
  };
}

export function resetPasswordMail(name: string, token: string) {
  return {
    subject: 'PODCASTYAP: şifre sıfırlama',
    ...layout(`Merhaba ${name}`, ['Şifreni sıfırlamak için aşağıdaki bağlantıyı kullan. Bağlantı 1 saat geçerlidir ve bir kez kullanılabilir.'], {
      label: 'Yeni şifre belirle',
      url: appUrl(`/sifre-sifirla?token=${encodeURIComponent(token)}`),
    }),
  };
}

export function accountExistsMail(name: string, resetToken: string) {
  return {
    subject: 'PODCASTYAP: bu e-postayla zaten hesabın var',
    ...layout(`Merhaba ${name}`, [
      'Bu e-posta adresiyle yeni bir hesap açılmak istendi, ama zaten bir PODCASTYAP hesabın var.',
      `Giriş sayfası: ${appUrl('/giris')}. Google ile kaydolduysan orada "Google ile devam et" düğmesini kullan.`,
      'Şifreni hatırlamıyorsan aşağıdaki bağlantıyla yeni bir şifre belirleyebilirsin (1 saat geçerli).',
    ], { label: 'Şifremi sıfırla', url: appUrl(`/sifre-sifirla?token=${encodeURIComponent(resetToken)}`) }),
  };
}
