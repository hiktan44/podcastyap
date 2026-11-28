import { loginWithPassword } from '@/server/accounts';
import { authRoute } from '@/server/auth-route';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const POST = authRoute({ label: 'login' }, async (body) => ({
  user: await loginWithPassword(body.email, body.password),
}));
