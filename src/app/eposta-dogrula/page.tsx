'use client'

import { Suspense, useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { Loader } from 'lucide-react'
import { AuthCard, Notice } from '@/components/auth/AuthCard'
import { postAuth } from '@/services/auth-client'

// E-postadaki doğrulama bağlantısı bu sayfaya gelir; sayfa belirteci POST ile gönderir.
// (Bağlantı önizlemesi yapan e-posta istemcileri GET ile belirteci tüketmesin diye.)
function Verify() {
  const token = useSearchParams().get('token') ?? ''
  const [error, setError] = useState<string | null>(token ? null : 'Bağlantı eksik. E-postadaki bağlantıyı yeniden aç.')
  const started = useRef(false)

  useEffect(() => {
    if (!token || started.current) return
    started.current = true
    postAuth('verify-email', { token })
      .then(() => window.location.replace('/create-podcast'))
      .catch((err) => setError(err instanceof Error ? err.message : 'E-posta doğrulanamadı.'))
  }, [token])

  return (
    <AuthCard eyebrow="Hesap" title="E-posta doğrulama" footer={<Link href="/giris" className="text-primary hover:underline">Giriş sayfasına git</Link>}>
      {error ? (
        <Notice kind="error">
          {error} Giriş sayfasında e-postan ve şifrenle giriş yapmayı denediğinde yeni bir doğrulama bağlantısı isteyebilirsin.
        </Notice>
      ) : (
        <p className="flex items-center gap-2 text-gray-300" role="status">
          <Loader size={16} className="animate-spin" /> E-postan doğrulanıyor…
        </p>
      )}
    </AuthCard>
  )
}

export default function VerifyEmailPage() {
  return (
    <Suspense fallback={null}>
      <Verify />
    </Suspense>
  )
}
