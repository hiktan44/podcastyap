// "Nasıl çalışıyor?" bölümü: miksaj masasındaki bir kanal gibi soldan sağa akan üç aşama.
// Numaralar gerçek bir sırayı anlatır: kaynak, senaryo ve çıktı.

const STAGES = [
  {
    n: '01',
    port: 'Giriş',
    title: 'Kaynağı ver',
    body: 'Metni yapıştır, bir web adresi yaz ya da dosya yükle. Adresin başına https veya www eklemen gerekmez; postaist.com/blog yazman yeter.',
    meta: 'Metin · Bağlantı · PDF, DOCX, TXT, MD',
  },
  {
    n: '02',
    port: 'İşleme',
    title: 'Senaryoyu oku, düzelt',
    body: 'Metin, Murat ile Elif arasında geçen bir sohbete dönüşür. Ses üretilmeden önce her satırı görür, istediğini değiştirirsin.',
    meta: 'Süre: 5–30 dakika',
  },
  {
    n: '03',
    port: 'Çıkış',
    title: 'Sesli veya video podcast üret',
    body: 'Sesli bölüm için iki ses seç. Video için aynı senaryoyu stüdyoya taşı, iki avatar ve pozlarını belirle. Konuşma sırasına göre kamera değişir.',
    meta: 'Ses dosyası · 1080p MP4',
  },
] as const

export function SignalChain() {
  return (
    <ol className="relative grid gap-px overflow-hidden rounded-lg border border-border bg-border md:grid-cols-3">
      {STAGES.map((stage, i) => (
        <li key={stage.n} className="relative flex flex-col gap-3 bg-secondary p-5">
          <div className="flex items-center gap-3 font-mono text-[11px] uppercase tracking-widest text-gray-400">
            <span className="text-primary">{stage.n}</span>
            <span aria-hidden="true" className="h-px flex-1 bg-border" />
            <span>{stage.port}</span>
            {i < STAGES.length - 1 && (
              <span aria-hidden="true" className="hidden text-gray-500 md:inline">
                →
              </span>
            )}
          </div>
          <h3 className="text-lg font-semibold text-foreground">{stage.title}</h3>
          <p className="text-sm leading-relaxed text-gray-300">{stage.body}</p>
          <p className="mt-auto pt-2 font-mono text-xs text-gray-400">{stage.meta}</p>
        </li>
      ))}
    </ol>
  )
}
