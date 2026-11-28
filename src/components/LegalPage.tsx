import Link from 'next/link'

// Yasal metin sayfaları (Gizlilik Politikası, Kullanım Şartları) için ortak düzen.

export const CONTACT_EMAIL = 'destek@podcastyap.com'
export const LEGAL_UPDATED = '29 Kasım 2026'

export function LegalPage({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <article className="mx-auto max-w-[68ch] pb-16">
      <p className="font-mono text-[11px] uppercase tracking-widest text-gray-400">Son güncelleme: {LEGAL_UPDATED}</p>
      <h1 className="mt-2 text-3xl font-bold">{title}</h1>
      <div className="mt-6 space-y-4 leading-relaxed text-gray-300 [&_a]:text-primary [&_a:hover]:underline [&_h2]:mt-10 [&_h2]:text-xl [&_h2]:font-semibold [&_h2]:text-foreground [&_li]:ml-5 [&_li]:list-disc [&_ul]:space-y-1">
        {children}
      </div>
      <p className="mt-12 border-t border-border pt-4 text-sm text-gray-400">
        Sorular için: <a className="text-primary hover:underline" href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>
        {' · '}
        <Link className="text-primary hover:underline" href="/gizlilik">Gizlilik Politikası</Link>
        {' · '}
        <Link className="text-primary hover:underline" href="/kullanim-sartlari">Kullanım Şartları</Link>
      </p>
    </article>
  )
}
