'use client'

import { Suspense, useEffect, useState } from 'react'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { AuthCard, Field, LegalNote, Notice, SubmitButton } from '@/components/auth/AuthCard'
import { GoogleButton, OrDivider } from '@/components/auth/GoogleButton'
import { AuthRequestError, fetchAuthConfig, postAuth, safeNextPath, useSession, type AuthConfig } from '@/services/auth-client'

function LoginForm() {
  const params = useSearchParams()
  const next = safeNextPath(params.get('next'))
  const session = useSession()
  const [config, setConfig] = useState<AuthConfig | null>(null)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [needsVerification, setNeedsVerification] = useState(false)

  useEffect(() => {
    fetchAuthConfig().then(setConfig)
  }, [])

  useEffect(() => {
    if (!session.loading && session.user) window.location.replace(next)
  }, [session.loading, session.user, next])

  const goNext = () => window.location.replace(next)

  const onSubmit = async (event: React.FormEvent) => {
    event.preventDefault()
    setBusy(true)
    setError(null)
    setNotice(null)
    setNeedsVerification(false)
    try {
      await postAuth('login', { email, password })
      goNext()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Giriş yapılamadı.')
      setNeedsVerification(err instanceof AuthRequestError && err.code === 'email_not_verified')
      setBusy(false)
    }
  }

  const resend = async () => {
    setError(null)
    try {
      const result = await postAuth('resend-verification', { email })
      setNotice(result.message ?? 'Doğrulama bağlantısı gönderildi.')
      setNeedsVerification(false)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Bağlantı gönderilemedi.')
    }
  }

  if (!config) {
    return <AuthCard eyebrow="Hesap" title="Giriş yap"><p className="text-sm text-gray-400" role="status">Yükleniyor…</p></AuthCard>
  }

  if (!config.enabled) {
    return <AuthCard eyebrow="Hesap" title="Giriş yap"><p className="text-sm text-gray-400">Giriş şu an kapalı. Lütfen daha sonra tekrar dene.</p></AuthCard>
  }

  return (
    <AuthCard
      eyebrow="Hesap"
      title="Giriş yap"
      intro="Podcast oluşturmak için hesabınla giriş yap."
      footer={config.email.register ? (
        <>Hesabın yok mu? <Link href={`/kayit?next=${encodeURIComponent(next)}`} className="text-primary hover:underline">Kayıt ol</Link></>
      ) : undefined}
    >
      <div className="space-y-4">
        {params.get('sifre') === 'yenilendi' && <Notice kind="success">Şifren güncellendi, giriş yaptın.</Notice>}
        {notice && <Notice kind="success">{notice}</Notice>}
        {error && (
          <Notice kind="error">
            {error}
            {needsVerification && config.email.register && (
              <button type="button" onClick={resend} className="mt-2 block text-primary underline">
                Doğrulama bağlantısını yeniden gönder
              </button>
            )}
          </Notice>
        )}
      </div>

      {config.clientId && (
        <div className="mt-4">
          <GoogleButton clientId={config.clientId} onSuccess={goNext} onError={setError} />
        </div>
      )}

      {config.email.login && (
        <>
          {config.clientId && <OrDivider />}
          <form onSubmit={onSubmit} className="space-y-4" noValidate>
            <Field label="E-posta" type="email" name="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
            <Field label="Şifre" type="password" name="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
            <div className="flex justify-end">
              <Link href="/sifremi-unuttum" className="text-sm text-primary hover:underline">Şifremi unuttum</Link>
            </div>
            <SubmitButton busy={busy}>E-postayla giriş yap</SubmitButton>
          </form>
        </>
      )}

      <div className="mt-6"><LegalNote /></div>
    </AuthCard>
  )
}

export default function LoginPage() {
  return (
    <Suspense fallback={null}>
      <LoginForm />
    </Suspense>
  )
}
