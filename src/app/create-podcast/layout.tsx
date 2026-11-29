'use client'

import { useEffect } from 'react'
import { usePathname } from 'next/navigation'
import { Loader } from 'lucide-react'
import { loginHref, useSession } from '@/services/auth-client'

// Podcast oluşturma adımları (ücretli yapay zekâ işlemleri) giriş ister. Giriş sistemi sunucuda
// kurulu değilse (authRequired=false) adımlar eskisi gibi açıktır. Asıl koruma sunucu uçlarındadır;
// bu kapı yalnız kullanıcıyı işin başında giriş sayfasına yönlendirir.
export default function CreatePodcastLayout({ children }: { children: React.ReactNode }) {
  const { loading, authRequired, user } = useSession()
  const pathname = usePathname()
  const blocked = authRequired && !user

  useEffect(() => {
    if (!loading && blocked) {
      // Tam sayfa yönlendirme: canlıda istemci tarafı router.replace ilk yüklemede bazen düşüyordu
      // ve sayfa "yönlendiriliyor" yazısında takılı kalıyordu.
      window.location.replace(loginHref(pathname))
    }
  }, [loading, blocked, pathname])

  if (loading || blocked) {
    return (
      <div className="flex items-center justify-center gap-2 py-24 text-gray-400" role="status">
        <Loader size={18} className="animate-spin" />
        {loading ? 'Yükleniyor…' : 'Giriş sayfasına yönlendiriliyor…'}
      </div>
    )
  }
  return <>{children}</>
}
