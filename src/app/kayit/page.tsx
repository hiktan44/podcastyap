'use client'

import { Suspense, useEffect, useState } from 'react'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { AuthCard, Field, LegalNote, Notice, SubmitButton } from '@/components/auth/AuthCard'
import { GoogleButton, OrDivider } from '@/components/auth/GoogleButton'
import { fetchAuthConfig, postAuth, safeNextPath, type AuthConfig } from '@/services/auth-client'

function RegisterForm() {
  const next = safeNextPath(useSearchParams().get('next'))
  const [config, setConfig] = useState<AuthConfig | null>(null)
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [sent, setSent] = useState<string | null>(null)

  useEffect(() => {
    fetchAuthConfig().then(setConfig)
  }, [])

  const onSubmit = async (event: React.FormEvent) => {
    event.preventDefault()
    setError(null)
    if (password.length < 8) {
      setError('Şifre en az 8 karakter olmalı.')
      return
    }
    setBusy(true)
    try {
      const result = await postAuth('register', { name, email, password })
      setSent(result.message ?? 'Doğrulama bağlantısı gönderildi.')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Kayıt yapılamadı.')
    } finally {
      setBusy(false)
    }
  }

  if (!config) {
    return <AuthCard eyebrow="Hesap" title="Kayıt ol"><p className="text-sm text-gray-400" role="status">Yükleniyor…</p></AuthCard>
  }

  if (sent) {
    return (
      <AuthCard eyebrow="Hesap" title="E-postanı kontrol et" footer={<Link href="/giris" className="text-primary hover:underline">Giriş sayfasına dön</Link>}>
        <Notice kind="success">{sent}</Notice>
        <p className="mt-4 text-sm text-gray-300">
          Bağlantıya tıkladığında hesabın açılır ve giriş yapmış olursun. Bağlantı 24 saat geçerlidir.
        </p>
      </AuthCard>
    )
  }

  return (
    <AuthCard
      eyebrow="Hesap"
      title="Kayıt ol"
      intro="Podcast oluşturmak için ücretsiz bir hesap aç."
      footer={<>Zaten hesabın var mı? <Link href={`/giris?next=${encodeURIComponent(next)}`} className="text-primary hover:underline">Giriş yap</Link></>}
    >
      {error && <div className="mb-4"><Notice kind="error">{error}</Notice></div>}

      {config.clientId && <GoogleButton clientId={config.clientId} onSuccess={() => window.location.replace(next)} onError={setError} />}

      {config.email.register ? (
        <>
          {config.clientId && <OrDivider />}
          <form onSubmit={onSubmit} className="space-y-4" noValidate>
            <Field label="Adın" name="name" autoComplete="name" required minLength={2} maxLength={80} value={name} onChange={(e) => setName(e.target.value)} />
            <Field label="E-posta" type="email" name="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
            <Field label="Şifre (en az 8 karakter)" type="password" name="new-password" autoComplete="new-password" required minLength={8} maxLength={128} value={password} onChange={(e) => setPassword(e.target.value)} />
            <SubmitButton busy={busy}>Hesap oluştur</SubmitButton>
          </form>
        </>
      ) : (
        <p className="mt-4 text-sm text-gray-400">E-postayla kayıt şu an kapalı{config.clientId ? '; Google ile devam edebilirsin' : ''}.</p>
      )}

      <div className="mt-6"><LegalNote /></div>
    </AuthCard>
  )
}

export default function RegisterPage() {
  return (
    <Suspense fallback={null}>
      <RegisterForm />
    </Suspense>
  )
}
