import { verifyEmail } from '@/server/accounts';
import { authRoute } from '@/server/auth-route';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// Bağlantı bir sayfaya (/eposta-dogrula) gider, sayfa bu uca POST eder: e-posta tarayıcılarının
// bağlantı önizlemesi (GET) belirteci tüketmesin.
export const POST = authRoute({ label: 'verify-email' }, async (body) => ({ user: await verifyEmail(body.token) }));
