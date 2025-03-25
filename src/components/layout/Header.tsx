'use client'

import { Suspense } from 'react'
import SearchBar from './SearchBar'
import Link from 'next/link'

export default function Header() {
  return (
    <header className="header-height border-b border-secondary bg-dark fixed top-0 right-0 left-[250px] z-10">
      <div className="h-full flex items-center justify-between px-6">
        <div className="flex items-center gap-6">
          <Link href="/" className="text-xl font-bold text-white">
            <span className="text-primary">PODCAST</span>YAP
          </Link>
          <nav className="hidden md:flex">
            <ul className="flex space-x-6">
              <li><Link href="/dashboard" className="text-gray-300 hover:text-primary transition-colors">Dashboard</Link></li>
              <li><Link href="/podcasts" className="text-gray-300 hover:text-primary transition-colors">Podcasts</Link></li>
              <li><Link href="/ai-voices" className="text-gray-300 hover:text-primary transition-colors">AI Voices</Link></li>
            </ul>
          </nav>
        </div>
        
        <div className="flex items-center gap-4">
          <Suspense fallback={<div className="w-64 h-10 bg-gray-800 animate-pulse rounded-lg"></div>}>
            <SearchBar />
          </Suspense>
          <div className="flex items-center gap-3">
            <button className="text-gray-300 hover:text-primary p-2 rounded-full hover:bg-gray-800">
              <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                <path d="M10 2a6 6 0 00-6 6v3.586l-.707.707A1 1 0 004 14h12a1 1 0 00.707-1.707L16 11.586V8a6 6 0 00-6-6zM10 18a3 3 0 01-3-3h6a3 3 0 01-3 3z" />
              </svg>
            </button>
            <button className="w-8 h-8 rounded-full bg-primary flex items-center justify-center text-white">
              HT
            </button>
          </div>
        </div>
      </div>
    </header>
  )
} 