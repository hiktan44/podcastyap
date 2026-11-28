import { resetPassword } from '@/server/accounts';
import { authRoute } from '@/server/auth-route';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const POST = authRoute({ label: 'reset-password' }, async (body) => ({
  user: await resetPassword(body.token, body.password),
}));
