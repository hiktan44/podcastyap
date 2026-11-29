import type { Metadata } from "next";
import { Figtree, JetBrains_Mono, Schibsted_Grotesk } from "next/font/google";
import "./globals.css";
import Sidebar from "@/components/layout/Sidebar";
import Header from "@/components/layout/Header";
import { PodcastProvider } from "@/context/PodcastContext";

// Başlık: Schibsted Grotesk (bir haber/yayın kuruluşunun yazı tipi). Gövde: Figtree.
// Yardımcı: JetBrains Mono (adım, süre, etiket). Hepsi Türkçe karakterler için latin-ext içerir.
const baslik = Schibsted_Grotesk({ subsets: ["latin", "latin-ext"], variable: "--font-baslik", display: "swap" });
const govde = Figtree({ subsets: ["latin", "latin-ext"], variable: "--font-govde", display: "swap" });
const mono = JetBrains_Mono({ subsets: ["latin", "latin-ext"], variable: "--font-mono", display: "swap" });

export const metadata: Metadata = {
  title: "PODCASTYAP — Metinden iki sesli podcast",
  description: "Bir yazıyı, web sayfasını ya da PDF'i iki sunuculu Türkçe bir podcast'e dönüştür.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="tr" className={`${baslik.variable} ${govde.variable} ${mono.variable}`}>
      <body>
        <PodcastProvider>
          <div className="flex min-h-screen bg-dark text-light">
            <Sidebar />
            <div className="min-w-0 flex-1 md:ml-[250px]">
              <Header />
              <main className="container-max mt-14 p-4 md:p-6">
                {children}
              </main>
            </div>
          </div>
        </PodcastProvider>
      </body>
    </html>
  );
}
