'use client'

import { useState } from 'react'
import Link from 'next/link'
import { AuthCard, Field, Notice, SubmitButton } from '@/components/auth/AuthCard'
import { postAuth } from '@/services/auth-client'

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [sent, setSent] = useState<string | null>(null)

  const onSubmit = async (event: React.FormEvent) => {
    event.preventDefault()
    setBusy(true)
    setError(null)
    try {
      const result = await postAuth('forgot-password', { email })
      setSent(result.message ?? 'Bağlantı gönderildi.')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'İstek gönderilemedi.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <AuthCard
      eyebrow="Hesap"
      title="Şifremi unuttum"
      intro="Hesabının e-posta adresini yaz; yeni şifre belirlemen için bir bağlantı gönderelim."
      footer={<Link href="/giris" className="text-primary hover:underline">Giriş sayfasına dön</Link>}
    >
      {sent ? (
        <Notice kind="success">{sent}</Notice>
      ) : (
        <form onSubmit={onSubmit} className="space-y-4" noValidate>
          {error && <Notice kind="error">{error}</Notice>}
          <Field label="E-posta" type="email" name="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
          <SubmitButton busy={busy}>Sıfırlama bağlantısı gönder</SubmitButton>
        </form>
      )}
    </AuthCard>
  )
}
