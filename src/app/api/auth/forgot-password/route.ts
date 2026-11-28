import { requestPasswordReset } from '@/server/accounts';
import { authRoute } from '@/server/auth-route';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const POST = authRoute({ label: 'forgot-password', needsMail: true }, async (body) => {
  await requestPasswordReset(body.email);
  return { message: 'Bu e-postayla bir hesap varsa şifre sıfırlama bağlantısı gönderdik. Bağlantı 1 saat geçerlidir.' };
});
