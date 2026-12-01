// Ana sayfadaki "yayın akışı" örnekleri: bir kaynak metin ve ondan üretilmiş kısa bir Murat–Elif diyaloğu.
// Örnek çıktıdır; sayfada da öyle etiketlenir.

export type Speaker = 'Murat' | 'Elif'

export interface SampleLine {
  speaker: Speaker
  /** Satırın başladığı an (saniye). */
  at: number
  text: string
}

export interface Sample {
  id: string
  label: string
  kind: string
  source: string
  lines: SampleLine[]
}

export const SAMPLES: Sample[] = [
  {
    id: 'urun',
    label: 'Ürün tanıtımı',
    kind: 'Ürün notu',
    source: 'Örnek randevu aracı, müşterilerin uygun saati seçmesine ve randevudan önce hatırlatma almasına imkân veriyor.',
    lines: [
      { speaker: 'Murat', at: 0, text: 'Bir randevu için karşılıklı mesajlaşmak yerine müşteri uygun saati kendisi seçse nasıl olur?' },
      { speaker: 'Elif', at: 7, text: 'Bu araç tam bunu yapıyor. Müşteri bağlantıyı açıyor, boş saatleri görüyor ve kendine uyanı seçiyor.' },
      { speaker: 'Murat', at: 15, text: 'Peki randevu yaklaşınca tekrar yazmak gerekiyor mu?' },
      { speaker: 'Elif', at: 20, text: 'Hatırlatmayı araç gönderiyor. Özellikle yoğun günlerde ekibin tek tek mesaj atmasına gerek kalmıyor.' },
    ],
  },
  {
    id: 'haber',
    label: 'Haber',
    kind: 'Metin',
    source:
      'Ege\'de üç köy, ortak kurdukları güneş enerjisi kooperatifiyle elektrik faturalarını yarıya indirdi. Panellerin parasını, köylülerin aylık küçük katkılarıyla ödüyorlar.',
    lines: [
      { speaker: 'Murat', at: 0, text: 'Bugün Ege\'den, faturasını yarıya indiren üç köyün hikâyesiyle başlıyoruz.' },
      { speaker: 'Elif', at: 6, text: 'Yarıya mı? Bunu bir şirket değil, köylülerin kendisi mi yapmış?' },
      { speaker: 'Murat', at: 11, text: 'Evet. Bir kooperatif kurmuşlar; paneller herkesin ayda biraz katkısıyla ödeniyor.' },
      { speaker: 'Elif', at: 18, text: 'Yani kimse tek başına büyük bir yatırım yapmak zorunda kalmıyor.' },
      { speaker: 'Murat', at: 23, text: 'Tam olarak. Ve üretilen elektrik, önce köyün kendi ihtiyacına gidiyor.' },
    ],
  },
  {
    id: 'blog',
    label: 'Blog yazısı',
    kind: 'Bağlantı',
    source:
      'Ekşi maya ekmeğin hamuru neden bir gece bekletilir? Uzun mayalanma, unun içindeki şekerleri bakterilere sindirtir; ekmek hem daha aromalı hem daha kolay sindirilir.',
    lines: [
      { speaker: 'Elif', at: 0, text: 'Murat, ekşi maya hamurunu neden bir gece bekletiyoruz? Hep merak etmişimdir.' },
      { speaker: 'Murat', at: 6, text: 'Çünkü asıl işi o gece bakteriler yapıyor. Unun içindeki şekerleri yavaş yavaş yiyorlar.' },
      { speaker: 'Elif', at: 13, text: 'Ekşimsi tat da oradan geliyor, değil mi?' },
      { speaker: 'Murat', at: 17, text: 'Evet. Üstelik bu ön sindirim sayesinde ekmek mideyi de daha az yoruyor.' },
      { speaker: 'Elif', at: 24, text: 'Yani acele etmemek, hem lezzet hem sağlık için iyi.' },
    ],
  },
  {
    id: 'rapor',
    label: 'Rapor',
    kind: 'PDF',
    source:
      'Rapora göre küçük işletmelerin e-ihracattaki en büyük engeli lojistik değil, müşteriyle kendi dilinde yazışamamak. Yanıt süresi kısaldıkça sipariş dönüşümü belirgin şekilde artıyor.',
    lines: [
      { speaker: 'Murat', at: 0, text: 'Bu raporda beni şaşırtan bir bulgu var: e-ihracatta en büyük engel kargo değil.' },
      { speaker: 'Elif', at: 7, text: 'Peki ne? Gümrük mü, ödeme mi?' },
      { speaker: 'Murat', at: 11, text: 'Dil. İşletmeler yabancı müşteriye kendi dilinde, hızlı yanıt veremiyor.' },
      { speaker: 'Elif', at: 17, text: 'Ve yanıt geciktikçe müşteri de başka satıcıya geçiyor.' },
      { speaker: 'Murat', at: 22, text: 'Rapor da bunu söylüyor: yanıt süresi kısaldıkça siparişler artıyor.' },
    ],
  },
]

export function timecode(seconds: number): string {
  const m = Math.floor(seconds / 60)
  const s = seconds % 60
  return `00:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
}
