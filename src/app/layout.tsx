import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import Sidebar from "@/components/layout/Sidebar";
import Header from "@/components/layout/Header";
import { PodcastProvider } from "@/context/PodcastContext";

const inter = Inter({ subsets: ["latin"] });

export const metadata: Metadata = {
  title: "PODCASTYAP - AI Powered Podcasting Platform",
  description: "Create, edit, and distribute AI-powered podcasts with multi-language support",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en">
      <body className={inter.className}>
        <PodcastProvider>
          <div className="flex min-h-screen bg-dark text-light">
            <Sidebar />
            <div className="flex-1 ml-[250px]">
              <Header />
              <main className="container-max mt-16 p-6">
                {children}
              </main>
            </div>
          </div>
        </PodcastProvider>
      </body>
    </html>
  );
}
