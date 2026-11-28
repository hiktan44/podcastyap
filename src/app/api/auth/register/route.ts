import { register } from '@/server/accounts';
import { authRoute } from '@/server/auth-route';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// Yanıt, e-postanın kayıtlı olup olmadığını belli etmez; hesap varsa sahibine e-postayla bildirilir.
export const POST = authRoute({ label: 'register', needsMail: true }, async (body) => {
  await register({ name: body.name, email: body.email, password: body.password });
  return { message: 'Doğrulama bağlantısını e-posta adresine gönderdik. Gelen kutunu (ve gereksiz klasörünü) kontrol et.' };
});
