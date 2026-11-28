'use client'

import { Suspense, useState } from 'react'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { AuthCard, Field, Notice, SubmitButton } from '@/components/auth/AuthCard'
import { postAuth } from '@/services/auth-client'

function ResetForm() {
  const token = useSearchParams().get('token') ?? ''
  const [password, setPassword] = useState('')
  const [repeat, setRepeat] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const onSubmit = async (event: React.FormEvent) => {
    event.preventDefault()
    setError(null)
    if (password.length < 8) {
      setError('Şifre en az 8 karakter olmalı.')
      return
    }
    if (password !== repeat) {
      setError('Şifreler aynı değil.')
      return
    }
    setBusy(true)
    try {
      await postAuth('reset-password', { token, password })
      window.location.replace('/create-podcast')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Şifre güncellenemedi.')
      setBusy(false)
    }
  }

  return (
    <AuthCard
      eyebrow="Hesap"
      title="Yeni şifre belirle"
      footer={<Link href="/sifremi-unuttum" className="text-primary hover:underline">Yeni bir sıfırlama bağlantısı iste</Link>}
    >
      {!token ? (
        <Notice kind="error">Bağlantı eksik. E-postadaki bağlantıyı yeniden aç ya da yeni bir bağlantı iste.</Notice>
      ) : (
        <form onSubmit={onSubmit} className="space-y-4" noValidate>
          {error && <Notice kind="error">{error}</Notice>}
          <Field label="Yeni şifre (en az 8 karakter)" type="password" name="new-password" autoComplete="new-password" required minLength={8} maxLength={128} value={password} onChange={(e) => setPassword(e.target.value)} />
          <Field label="Yeni şifre (tekrar)" type="password" name="new-password-repeat" autoComplete="new-password" required value={repeat} onChange={(e) => setRepeat(e.target.value)} />
          <SubmitButton busy={busy}>Şifreyi güncelle ve giriş yap</SubmitButton>
        </form>
      )}
    </AuthCard>
  )
}

export default function ResetPasswordPage() {
  return (
    <Suspense fallback={null}>
      <ResetForm />
    </Suspense>
  )
}
