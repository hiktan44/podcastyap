'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { LogOut } from 'lucide-react'
import { loginHref, logout, useSession } from '@/services/auth-client'

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  const letters = (parts[0]?.[0] ?? '') + (parts.length > 1 ? parts[parts.length - 1][0] : '')
  return letters.toLocaleUpperCase('tr-TR') || '?'
}

/** Header'daki hesap alanı: giriş yapılmadıysa "Giriş yap", yapıldıysa ad/e-posta ve çıkış. */
export default function UserMenu() {
  const { loading, authRequired, user } = useSession()
  const pathname = usePathname()
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const close = (event: MouseEvent) => {
      if (!ref.current?.contains(event.target as Node)) setOpen(false)
    }
    const onKey = (event: KeyboardEvent) => event.key === 'Escape' && setOpen(false)
    document.addEventListener('mousedown', close)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', close)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  if (loading) {
    return <div className="h-8 w-8 animate-pulse rounded-full bg-gray-800" aria-hidden="true" />
  }

  if (!user) {
    if (!authRequired) return null
    return (
      <Link href={loginHref(pathname === '/giris' ? '/create-podcast' : pathname)} className="primary-btn whitespace-nowrap px-3 py-1.5 text-sm">
        Giriş yap
      </Link>
    )
  }

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label={`Hesap menüsü: ${user.name}`}
        className="flex h-8 w-8 items-center justify-center overflow-hidden rounded-full bg-primary text-sm font-semibold text-primary-foreground"
      >
        {user.picture ? (
          // Google profil fotoğrafı; next/image alan adı izni gerektirmesin diye düz img.
          // eslint-disable-next-line @next/next/no-img-element
          <img src={user.picture} alt="" referrerPolicy="no-referrer" className="h-full w-full object-cover" />
        ) : (
          initials(user.name)
        )}
      </button>
      {open && (
        <div role="menu" className="absolute right-0 mt-2 w-64 rounded-lg border border-border bg-secondary p-2 shadow-xl">
          <div className="px-3 py-2">
            <p className="truncate font-medium">{user.name}</p>
            <p className="truncate text-sm text-gray-400">{user.email}</p>
          </div>
          <button
            type="button"
            role="menuitem"
            onClick={() => logout()}
            className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-left text-sm text-gray-300 hover:bg-gray-800 hover:text-foreground"
          >
            <LogOut size={16} />
            Çıkış yap
          </button>
        </div>
      )}
    </div>
  )
}
