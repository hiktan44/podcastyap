import type { Metadata } from 'next'
import Link from 'next/link'
import { ArrowRight, AudioLines, Megaphone, ScanFace, Video } from 'lucide-react'
import { RundownDemo } from '@/components/landing/RundownDemo'
import { SignalChain } from '@/components/landing/SignalChain'
import { VoiceStrip } from '@/components/landing/VoiceStrip'
import { Faq } from '@/components/landing/Faq'
import { VIDEO_PODCAST_EXAMPLE_ID } from '@/components/landing/VideoPodcastDemo'
import { VideoPodcastPlayer } from '@/components/landing/VideoPodcastPlayer'
import { OzellikTuru } from '@/components/landing/OzellikTuru'
import { SesyazLandingEmbed } from '@/components/landing/SesyazLandingEmbed'

export const metadata: Metadata = {
  title: 'Podcastyap | Türkçe Sesli ve Video Podcast Oluştur',
  description:
    'Ürün sayfanı, bir yazıyı ya da belgeyi Türkçe podcaste dönüştür. Senaryoyu düzenle, iki sunucu avatarı ve pozlarını seç, 1080p video veya sesli bölüm oluştur.',
}

function SectionHead({ eyebrow, title, id }: { eyebrow: string; title: string; id: string }) {
  return (
    <div className="mb-6 flex items-baseline gap-4">
      <span className="font-mono text-[11px] uppercase tracking-widest text-gray-400">{eyebrow}</span>
      <h2 id={id} className="text-2xl font-semibold text-foreground md:text-[1.75rem]">
        {title}
      </h2>
    </div>
  )
}

export default function Home() {
  return (
    <div className="space-y-20 pb-16 pt-4">
      <SesyazLandingEmbed />
      <section aria-labelledby="hero-baslik" className="grid items-center gap-8 min-[1120px]:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
        <div className="space-y-5">
          <h1 id="hero-baslik" className="max-w-[17ch] text-4xl font-bold leading-[1.08] text-foreground md:text-5xl">
            Ürününü iki sunuculu video podcast ile anlat.
          </h1>
          <p className="max-w-[48ch] text-lg leading-relaxed text-gray-300">
            Ürün sayfanı, bir yazıyı ya da belgeyi Türkçe bir sohbete dönüştür.
            Senaryoyu düzenle, avatarları ve pozlarını seç, video veya sesli podcast oluştur.
          </p>
          <div className="flex flex-wrap items-center gap-3">
            <Link href="/video-podcast" className="primary-btn gap-2 px-5 py-2.5">
              <Video size={17} aria-hidden="true" /> Video podcast yap
            </Link>
            <Link href="/create-podcast" className="inline-flex items-center gap-2 rounded-md border border-border px-4 py-2.5 font-medium text-foreground hover:border-primary">
              <AudioLines size={17} aria-hidden="true" /> Sesli podcast yap
            </Link>
          </div>
        </div>
        <figure className="min-w-0 overflow-hidden rounded-xl border border-border bg-secondary">
          <VideoPodcastPlayer youtubeId={VIDEO_PODCAST_EXAMPLE_ID} />
          <figcaption className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-4 py-3 text-sm sm:px-5">
            <span className="font-semibold text-foreground">Murat ve Elif mikrofon başında</span>
            <span className="text-gray-300">Örnek bölüm · 9 dk 16 sn</span>
          </figcaption>
        </figure>
      </section>

      <section aria-labelledby="urun-tanitimi" className="grid items-start gap-6 min-[1120px]:grid-cols-[minmax(0,.9fr)_minmax(0,1.1fr)]">
        <div className="space-y-5">
          <div className="space-y-2">
            <h2 id="urun-tanitimi" className="text-2xl font-semibold text-foreground md:text-[1.75rem]">Ürün tanıtımı için video podcast</h2>
            <p className="max-w-[52ch] leading-relaxed text-gray-300">
              Bir sunucu müşterinin sorularını sorsun, diğeri ürünün nasıl kullanıldığını anlatsın.
              Ürün sayfanı veya lansman notlarını senaryonun kaynağı olarak kullanabilirsin.
            </p>
          </div>
          <ul className="grid gap-3 text-sm text-gray-300">
            <li className="flex items-start gap-3">
              <Megaphone size={18} aria-hidden="true" className="mt-0.5 shrink-0 text-primary" />
              <span><strong className="text-foreground">Lansman ve özellik duyurusu.</strong> Nelerin değiştiğini, kime hitap ettiğini ve hangi işi kolaylaştırdığını anlat.</span>
            </li>
            <li className="flex items-start gap-3">
              <ScanFace size={18} aria-hidden="true" className="mt-0.5 shrink-0 text-primary" />
              <span><strong className="text-foreground">Avatar ve poz seçimi.</strong> İki sunucuyu ayrı seç. Bir avatara tıklayıp diğer kamera açılarını ve stüdyo görünümlerini gör.</span>
            </li>
            <li className="flex items-start gap-3">
              <Video size={18} aria-hidden="true" className="mt-0.5 shrink-0 text-primary" />
              <span><strong className="text-foreground">Yatay 1080p video.</strong> Kamera konuşan sunucuya geçer. Çıktıyı ürün sayfan, YouTube veya satış sunumunda kullanabilirsin.</span>
            </li>
          </ul>
        </div>
        <RundownDemo />
      </section>

      <section aria-labelledby="nasil-calisiyor" className="scroll-mt-20">
        <SectionHead eyebrow="Üretim adımları" title="Nasıl çalışıyor?" id="nasil-calisiyor" />
        <SignalChain />
      </section>

      <OzellikTuru />

      <section aria-labelledby="sesler" className="grid gap-8 min-[1200px]:grid-cols-[minmax(0,17rem)_minmax(0,1fr)]">
        <div className="space-y-3">
          <span className="font-mono text-[11px] uppercase tracking-widest text-gray-400">Kanal başına bir ses</span>
          <h2 id="sesler" className="text-2xl font-semibold text-foreground md:text-[1.75rem]">
            Otuz ses, iki sandalye
          </h2>
          <p className="text-sm leading-relaxed text-gray-300">
            Murat ve Elif’e hazır seslerden istediğini ver. Varsayılanlar olgun bir erkek ve kararlı bir kadın sesi;
            beğenmezsen senaryo adımında değiştirirsin.
          </p>
        </div>
        <VoiceStrip />
      </section>

      <section aria-labelledby="sss">
        <SectionHead eyebrow="SSS" title="Sık sorulanlar" id="sss" />
        <Faq />
      </section>

      <section className="flex flex-col items-start justify-between gap-6 rounded-lg border border-border bg-secondary p-6 md:flex-row md:items-center md:p-8">
        <div className="space-y-1">
          <h2 className="text-xl font-semibold text-foreground">İlk ürün tanıtımını hazırla.</h2>
          <p className="text-sm text-gray-300">Ürün sayfandan bir senaryo hazırla veya yazdığın senaryoyu stüdyoya getir.</p>
        </div>
        <Link href="/video-podcast" className="primary-btn shrink-0 gap-2 px-5 py-2.5">
          Video podcast yap <ArrowRight size={16} aria-hidden="true" />
        </Link>
      </section>
    </div>
  )
}
