import Link from 'next/link'

// Giriş, kayıt ve şifre sayfalarının ortak kartı.

export function AuthCard({ eyebrow, title, intro, children, footer }: {
  eyebrow: string
  title: string
  intro?: React.ReactNode
  children: React.ReactNode
  footer?: React.ReactNode
}) {
  return (
    <div className="mx-auto mt-10 max-w-md rounded-xl border border-border bg-secondary p-8">
      <p className="font-mono text-[11px] uppercase tracking-widest text-gray-400">{eyebrow}</p>
      <h1 className="mt-2 text-3xl font-bold">{title}</h1>
      {intro && <p className="mt-3 text-gray-300">{intro}</p>}
      <div className="mt-6">{children}</div>
      {footer && <div className="mt-8 border-t border-border pt-4 text-sm text-gray-400">{footer}</div>}
    </div>
  )
}

export function Field({ label, ...input }: { label: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className="block">
      <span className="mb-1 block text-sm text-gray-300">{label}</span>
      <input
        {...input}
        className="w-full rounded-lg border border-input bg-background px-3 py-2 text-foreground placeholder:text-gray-500 focus:border-primary focus:outline-none"
      />
    </label>
  )
}

export function Notice({ kind, children }: { kind: 'error' | 'success'; children: React.ReactNode }) {
  const style = kind === 'error'
    ? 'border-red-500/40 bg-red-500/10 text-red-400'
    : 'border-green-500/40 bg-green-500/10 text-green-400'
  return (
    <div className={`rounded-lg border p-3 text-sm ${style}`} role={kind === 'error' ? 'alert' : 'status'}>
      {children}
    </div>
  )
}

export function LegalNote() {
  return (
    <p className="text-xs leading-relaxed text-gray-400">
      Devam ederek <Link href="/kullanim-sartlari" className="text-primary hover:underline">Kullanım Şartları</Link>&apos;nı
      kabul etmiş olursun. Kişisel verilerinin nasıl işlendiği{' '}
      <Link href="/gizlilik" className="text-primary hover:underline">Gizlilik Politikası</Link>&apos;nda anlatılır.
    </p>
  )
}

export function SubmitButton({ busy, children }: { busy: boolean; children: React.ReactNode }) {
  return (
    <button type="submit" disabled={busy} className="primary-btn w-full disabled:cursor-not-allowed disabled:opacity-60">
      {busy ? 'Lütfen bekle…' : children}
    </button>
  )
}
