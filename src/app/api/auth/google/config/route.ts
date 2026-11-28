import { json } from '@/server/guard';
import { googleClientId } from '@/server/google-auth';
import { isDatabaseConfigured } from '@/server/db';
import { isMailConfigured } from '@/server/mailer';
import { isAuthConfigured, isGoogleLoginEnabled, isSessionConfigured } from '@/server/session';

// Giriş sayfası için herkese açık yapılandırma. Google istemci kimliği gizli değildir; çalışma anında
// verildiği için NEXT_PUBLIC_ değişkeni ve yeniden derleme gerekmez.

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export function GET() {
  const emailLogin = isSessionConfigured() && isDatabaseConfigured();
  return json({
    enabled: isAuthConfigured(),
    clientId: isGoogleLoginEnabled() ? googleClientId() : null,
    email: { login: emailLogin, register: emailLogin && isMailConfigured() },
  });
}
