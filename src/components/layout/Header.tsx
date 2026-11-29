'use client'

import { Suspense } from 'react'
import SearchBar from './SearchBar'
import Link from 'next/link'
import Logo from './Logo'
import UserMenu from './UserMenu'
import { SIDEBAR_TOGGLE_EVENT } from './Sidebar'
import { Menu } from 'lucide-react'

export default function Header() {
  return (
    <header className="header-height border-b border-border bg-background/95 backdrop-blur fixed top-0 right-0 left-0 md:left-[250px] z-10">
      <div className="h-full flex items-center justify-between gap-3 px-4 md:px-6">
        <div className="flex items-center gap-3 md:gap-6">
          <button
            type="button"
            aria-label="Menüyü aç"
            aria-controls="kenar-cubugu"
            onClick={() => window.dispatchEvent(new Event(SIDEBAR_TOGGLE_EVENT))}
            className="-ml-2 rounded-md p-2 text-gray-300 hover:bg-gray-800 hover:text-foreground md:hidden"
          >
            <Menu size={20} aria-hidden="true" />
          </button>
          <Link href="/" aria-label="PODCASTYAP ana sayfa" className="md:hidden">
            <Logo />
          </Link>
          <nav className="hidden md:flex">
            <ul className="flex space-x-6">
              <li><Link href="/dashboard" className="text-gray-300 hover:text-primary transition-colors">Panel</Link></li>
              <li><Link href="/podcasts" className="text-gray-300 hover:text-primary transition-colors">Podcastler</Link></li>
              <li><Link href="/ai-voices" className="text-gray-300 hover:text-primary transition-colors">Yapay zekâ sesleri</Link></li>
            </ul>
          </nav>
        </div>
        
        <div className="flex items-center gap-4">
          <div className="hidden sm:block">
            <Suspense fallback={<div className="w-64 h-10 bg-gray-800 animate-pulse rounded-lg"></div>}>
              <SearchBar />
            </Suspense>
          </div>
          <div className="flex items-center gap-3">
            <button aria-label="Bildirimler" className="text-gray-300 hover:text-primary p-2 rounded-full hover:bg-gray-800">
              <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                <path d="M10 2a6 6 0 00-6 6v3.586l-.707.707A1 1 0 004 14h12a1 1 0 00.707-1.707L16 11.586V8a6 6 0 00-6-6zM10 18a3 3 0 01-3-3h6a3 3 0 01-3 3z" />
              </svg>
            </button>
            <UserMenu />
          </div>
        </div>
      </div>
    </header>
  )
} 