'use client'

import { useEffect, useState } from 'react'
import { usePathname } from 'next/navigation'
import Link from 'next/link'
import Logo from './Logo'
import { 
  BarChart, 
  Mic, 
  Settings, 
  Users, 
  Headphones, 
  Globe,
  CreditCard,
  Bot,
  TrendingUp,
  Home,
  Layers,
  Bookmark,
  Sparkles,
  Plus,
  Video,
  Library
} from 'lucide-react'
import { useArchiveStatus } from '@/services/episodes-client'

/** Başlıktaki menü düğmesinin kenar çubuğu çekmecesini açıp kapatmak için yaydığı olay. */
export const SIDEBAR_TOGGLE_EVENT = 'podcastyap:kenar-cubugu'

const categories = [
  { name: 'Anasayfa', path: '/', icon: Home },
  { name: 'Dashboard', path: '/dashboard', icon: BarChart },
  { name: 'Podcastler', path: '/podcasts', icon: Mic },
  { name: 'Podcast Oluştur', path: '/create-podcast', icon: Plus, highlight: true },
  { name: 'Video Podcast Yap', path: '/video-podcast', icon: Video },
  { name: 'Telaffuz', path: '/pronunciations', icon: Headphones },
  { name: 'Sunucular', path: '/hosts', icon: Users },
  { name: 'Özellikler', path: '/features', icon: Sparkles },
  { name: 'Podcastleri Keşfet', path: '/explore', icon: Bookmark },
  { name: 'Fiyatlandırma', path: '/pricing', icon: CreditCard },
]

const aiCategories = [
  { name: 'Podcast Oluşturucu', path: '/podcast-generator', icon: Bot },
  { name: 'AI Sesleri', path: '/ai-voices', icon: Layers },
  { name: 'Hume AI', path: '/hume-ai', icon: TrendingUp },
  { name: 'Doc2Podcast', path: '/doc2podcast', icon: Globe },
]

/** Bölüm arşivi açıksa (embedding anahtarı tanımlıysa) "Podcastler"in altına eklenir. */
const archiveCategory = { name: 'Bölümlerim', path: '/bolumlerim', icon: Library }

export default function Sidebar() {
  const pathname = usePathname()
  const archive = useArchiveStatus()
  const platform = archive.archive
    ? [...categories.slice(0, 3), archiveCategory, ...categories.slice(3)]
    : categories
  const [activeLink, setActiveLink] = useState(pathname)

  // Dar ekranlarda (1024px altı) kenar çubuğu çekmecedir; başlıktaki menü düğmesi açar.
  const [open, setOpen] = useState(false)

  // Sayfanın pathnameini takip ederek aktif linki güncelleme; sayfa değişince çekmece kapanır.
  useEffect(() => {
    setActiveLink(pathname)
    setOpen(false)
  }, [pathname])

  useEffect(() => {
    const toggle = () => setOpen((value) => !value)
    const onKey = (event: KeyboardEvent) => event.key === 'Escape' && setOpen(false)
    window.addEventListener(SIDEBAR_TOGGLE_EVENT, toggle)
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener(SIDEBAR_TOGGLE_EVENT, toggle)
      window.removeEventListener('keydown', onKey)
    }
  }, [])

  // Link tıklamalarını yönet, aktif linki güncelle
  const handleLinkClick = (path: string) => {
    setActiveLink(path)
  }

  return (
    <>
    {open && (
      <button
        type="button"
        aria-label="Menüyü kapat"
        onClick={() => setOpen(false)}
        className="fixed inset-0 z-30 bg-black/60 md:hidden"
      />
    )}
    <aside
      id="kenar-cubugu"
      className={`fixed bottom-0 left-0 top-0 z-40 w-[250px] overflow-y-auto border-r border-border bg-background p-4 transition-transform duration-200 md:z-20 md:translate-x-0 ${
        open ? 'translate-x-0' : 'invisible -translate-x-full md:visible'
      }`}
    >
      <div className="mb-8 mt-2">
        <Link 
          href="/" 
          className="block"
          onClick={() => handleLinkClick('/')}
        >
          <Logo />
        </Link>
      </div>
      
      <nav className="space-y-8">
        <div>
          <h2 className="font-mono text-[11px] uppercase tracking-widest text-gray-400 mb-2 px-3">Platform</h2>
          <ul className="space-y-1">
            {platform.map((category) => {
              const Icon = category.icon
              const isActive = activeLink === category.path || (category.path === '/bolumlerim' && activeLink.startsWith('/bolumlerim/'))
              return (
                <li key={category.name}>
                  <Link
                    href={category.path}
                    onClick={() => handleLinkClick(category.path)}
                    className={`flex items-center gap-3 px-3 py-2 rounded-lg transition-colors ${
                      'highlight' in category && category.highlight 
                        ? 'bg-primary text-primary-foreground font-semibold hover:bg-primary/90' 
                        : isActive
                          ? 'bg-gray-800 text-primary'
                          : 'text-gray-300 hover:bg-gray-800 hover:text-primary'
                    }`}
                  >
                    <Icon className="w-5 h-5" />
                    <span>{category.name}</span>
                  </Link>
                </li>
              )
            })}
          </ul>
        </div>

        <div>
          <h2 className="font-mono text-[11px] uppercase tracking-widest text-gray-400 mb-2 px-3">Yapay zekâ</h2>
          <ul className="space-y-1">
            {aiCategories.map((category) => {
              const Icon = category.icon
              const isActive = activeLink === category.path
              return (
                <li key={category.name}>
                  <Link
                    href={category.path}
                    onClick={() => handleLinkClick(category.path)}
                    className={`flex items-center gap-3 px-3 py-2 rounded-lg transition-colors ${
                      isActive
                        ? 'bg-gray-800 text-primary'
                        : 'text-gray-300 hover:bg-gray-800 hover:text-primary'
                    }`}
                  >
                    <Icon className="w-5 h-5" />
                    <span>{category.name}</span>
                  </Link>
                </li>
              )
            })}
          </ul>
        </div>

        <div className="pt-4 mt-4 border-t border-gray-800">
          <Link
            href="/settings"
            onClick={() => handleLinkClick('/settings')}
            className={`flex items-center gap-3 px-3 py-2 rounded-lg transition-colors ${
              activeLink === '/settings'
                ? 'bg-gray-800 text-primary'
                : 'text-gray-300 hover:bg-gray-800 hover:text-primary'
            }`}
          >
            <Settings className="w-5 h-5" />
            <span>Ayarlar</span>
          </Link>
          <p className="mt-4 px-3 text-xs text-gray-400">
            <Link href="/gizlilik" className="hover:text-primary">Gizlilik</Link>
            {' · '}
            <Link href="/kullanim-sartlari" className="hover:text-primary">Kullanım Şartları</Link>
          </p>
        </div>
      </nav>
    </aside>
    </>
  )
} 