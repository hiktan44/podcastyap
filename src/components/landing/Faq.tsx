import Link from 'next/link'
import { Plus } from 'lucide-react'

const QUESTIONS: Array<{ q: string; a: React.ReactNode }> = [
  {
    q: 'Hangi dosyaları yükleyebilirim?',
    a: 'PDF, DOCX, TXT ve MD. Taranmış (görüntü olarak kaydedilmiş) PDF’lerde metin bulunmadığı için önce metne çevrilmeleri gerekir.',
  },
  {
    q: 'Web adresini nasıl yazmalıyım?',
    a: 'Tarayıcının adres çubuğuna yazdığın gibi: postaist.com ya da postaist.com/blog/yazi yeterli. https ve www’yi biz ekleriz.',
  },
  {
    q: 'Senaryoyu değiştirebilir miyim?',
    a: 'Evet. Ses üretimi senaryo onaylandıktan sonra başlar; o ana kadar satırları silebilir, yeniden yazabilir, sırayı değiştirebilirsin.',
  },
  {
    q: 'Sesler Türkçe mi konuşuyor?',
    a: 'Evet, senaryo Türkçe yazılır ve Türkçe okunur. Seslerin karakterleri farklıdır; seçmeden önce her birinin kısa bir örneğini dinleyebilirsin.',
  },
  {
    q: 'Ürün sayfamdan video podcast yapabilir miyim?',
    a: (
      <>
        Evet. Ürün sayfanın adresini kaynak olarak ekle, oluşan senaryoyu düzenle ve “Bu senaryodan video yap” seçeneğiyle{' '}
        <Link href="/video-podcast" className="text-primary underline underline-offset-2 hover:no-underline">video stüdyosunu</Link>
        {' '}aç. İki avatarı ve pozlarını seçip yatay 1080p videoyu oluşturabilirsin.
      </>
    ),
  },
  {
    q: 'Neden giriş yapmam gerekiyor?',
    a: 'Senaryo ve ses üretimi ücretli işlem gücü kullanır; giriş, bu kaynağın kötüye kullanılmasını önler. Google hesabınla ya da e-postanla giriş yapabilirsin.',
  },
  {
    q: 'Yüklediğim metinler ne oluyor?',
    a: (
      <>
        Metin yalnızca podcast’i üretmek için işlenir. Ayrıntılar{' '}
        <Link href="/gizlilik" className="text-primary underline underline-offset-2 hover:no-underline">
          gizlilik politikasında
        </Link>
        .
      </>
    ),
  },
]

export function Faq() {
  return (
    <div className="divide-y divide-border border-y border-border">
      {QUESTIONS.map(({ q, a }) => (
        <details key={q} className="group">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-4 text-left font-medium text-foreground marker:content-none hover:text-primary [&::-webkit-details-marker]:hidden">
            {q}
            <Plus
              size={16}
              aria-hidden="true"
              className="shrink-0 text-gray-400 transition-transform duration-200 group-open:rotate-45"
            />
          </summary>
          <p className="max-w-[65ch] pb-4 text-sm leading-relaxed text-gray-300">{a}</p>
        </details>
      ))}
    </div>
  )
}
