import { resendVerification } from '@/server/accounts';
import { authRoute } from '@/server/auth-route';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const POST = authRoute({ label: 'resend-verification', needsMail: true }, async (body) => {
  await resendVerification(body.email);
  return { message: 'Hesabın doğrulanmamışsa yeni bir doğrulama bağlantısı gönderdik.' };
});
