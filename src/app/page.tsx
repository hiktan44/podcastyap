import type { Metadata } from 'next'
import Link from 'next/link'
import { ArrowRight } from 'lucide-react'
import { RundownDemo } from '@/components/landing/RundownDemo'
import { SignalChain } from '@/components/landing/SignalChain'
import { VoiceStrip } from '@/components/landing/VoiceStrip'
import { Faq } from '@/components/landing/Faq'
import { VideoPodcastDemo } from '@/components/landing/VideoPodcastDemo'

export const metadata: Metadata = {
  title: 'PODCASTYAP — Metinden iki sesli podcast',
  description:
    'Bir yazıyı, web sayfasını ya da PDF’i Murat ile Elif’in sohbet ettiği Türkçe bir podcast’e dönüştür. Senaryoyu düzenle, sesleri seç, dinle.',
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
      <section aria-labelledby="hero-baslik" className="grid items-center gap-10 min-[1200px]:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
        <div className="space-y-6">
          <p className="font-mono text-[11px] uppercase tracking-widest text-primary">Metin girer, sohbet çıkar</p>
          <h1 id="hero-baslik" className="text-4xl font-bold leading-[1.08] text-foreground md:text-5xl">
            Okuduğun her şey, iki kişilik bir sohbete dönüşsün.
          </h1>
          <p className="max-w-[46ch] text-lg leading-relaxed text-gray-300">
            Bir yazıyı, web sayfasını ya da PDF’i ver; Murat ile Elif onu kendi aralarında konuşarak anlatsın.
            Senaryoyu önce sen okursun, sesler sonra gelir.
          </p>
          <div className="flex flex-wrap items-center gap-3">
            <Link href="/create-podcast" className="primary-btn gap-2 px-5 py-2.5">
              Podcast oluştur <ArrowRight size={16} aria-hidden="true" />
            </Link>
            <a
              href="#nasil-calisiyor"
              className="rounded-md px-4 py-2.5 text-gray-300 underline-offset-4 hover:text-foreground hover:underline"
            >
              Nasıl çalışıyor?
            </a>
          </div>
        </div>
        <RundownDemo />
      </section>

      <VideoPodcastDemo />

      <section aria-labelledby="nasil-calisiyor" className="scroll-mt-20">
        <SectionHead eyebrow="Sinyal yolu" title="Nasıl çalışıyor?" id="nasil-calisiyor" />
        <SignalChain />
      </section>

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
          <h2 className="text-xl font-semibold text-foreground">Elindeki ilk metinle dene.</h2>
          <p className="text-sm text-gray-300">Giriş yap, kaynağı ver, senaryoyu birkaç dakikada oku.</p>
        </div>
        <Link href="/create-podcast" className="primary-btn shrink-0 gap-2 px-5 py-2.5">
          Podcast oluştur <ArrowRight size={16} aria-hidden="true" />
        </Link>
      </section>
    </div>
  )
}
