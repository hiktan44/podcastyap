'use client'

import { Suspense } from 'react'
import Link from 'next/link'
import { ArrowRight } from 'lucide-react'

export default function Home() {
  return (
    <Suspense fallback={<div>Loading...</div>}>
      <div className="space-y-16">
        {/* Hero Section */}
        <section className="py-12 md:py-24 bg-dark">
          <div className="container-max">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8 items-center">
              <div className="space-y-6">
                <h1 className="text-4xl md:text-6xl font-bold text-light">
                  AI Powered <span className="text-primary">Podcasting</span>
                </h1>
                <p className="text-xl text-gray-300">
                  Create professional podcasts with AI voices, transcriptions, and multi-language support.
                </p>
                <div className="flex gap-4">
                  <Link href="/create-podcast" className="primary-btn flex items-center gap-2">
                    <span>Podcast Oluştur</span>
                    <ArrowRight size={16} />
                  </Link>
                  <button className="border border-gray-600 hover:border-primary text-white py-2 px-4 rounded">
                    <span>Demo Dinle</span>
                  </button>
                </div>
              </div>
              <div className="relative h-64 md:h-96 bg-gradient-to-br from-primary/15 via-secondary to-secondary border border-border flex items-center justify-center rounded-lg">
                {/* Gerçek resim yüklenemeyebilir, bunun yerine dekoratif bir ikon ve metin gösterelim */}
                <div className="text-center">
                  <div className="text-primary text-5xl mb-4">🎙️</div>
                  <p className="text-gray-400">Podcast Dashboard</p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Features Section */}
        <section className="py-16">
          <div className="container-max">
            <h2 className="text-3xl font-bold mb-12 text-center">Podcasting Platform Features</h2>
            <div className="feature-grid">
              {[
                { title: 'AI Voice Generation', icon: '🎙️', description: 'Create natural sounding voices with our AI technology' },
                { title: 'Multi-language Support', icon: '🌐', description: 'Translate and dub your podcasts into multiple languages' },
                { title: 'Text to Podcast', icon: '📝', description: 'Convert articles and text content into podcast episodes' },
                { title: 'Audio Editing Tools', icon: '✂️', description: 'Professional-grade tools for perfect audio quality' },
                { title: 'Distribution', icon: '📢', description: 'Publish to all major podcast platforms with one click' },
                { title: 'Analytics', icon: '📊', description: 'Detailed listener analytics and engagement metrics' },
              ].map((feature, index) => (
                <div key={index} className="bg-secondary p-6 rounded-lg hover:shadow-md transition-all hover:bg-opacity-80">
                  <div className="text-4xl mb-4">{feature.icon}</div>
                  <h3 className="text-xl font-semibold mb-2">{feature.title}</h3>
                  <p className="text-gray-300">{feature.description}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Demo Player Section */}
        <section className="py-16 bg-secondary">
          <div className="container-max">
            <h2 className="text-3xl font-bold mb-12 text-center">Try Our AI Voices</h2>
            <div className="max-w-3xl mx-auto bg-dark p-6 rounded-lg">
              <div className="mb-6">
                <h3 className="text-xl font-medium mb-2">Sample Podcast</h3>
                <p className="text-gray-300 text-sm">Listen to samples generated with our AI technology</p>
              </div>
              <div className="bg-black/30 p-4 rounded-md flex items-center gap-4">
                <button className="bg-primary text-primary-foreground rounded-full w-12 h-12 flex items-center justify-center">
                  <span className="sr-only">Play</span>
                  ▶
                </button>
                <div className="flex-1">
                  <div className="h-2 bg-gray-700 rounded-full overflow-hidden">
                    <div className="bg-primary h-full w-1/3"></div>
                  </div>
                  <div className="flex justify-between text-xs text-gray-400 mt-1">
                    <span>1:23</span>
                    <span>4:56</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>
      </div>
    </Suspense>
  )
}
