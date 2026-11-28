'use client'

// İSTEMCİ TARAFI: Oturum bilgisi ve "Google ile Giriş" yardımcıları. Oturum çerezi httpOnly'dir;
// tarayıcı kodu onu görmez, kullanıcıyı /api/auth/me ucundan öğrenir.

import { useEffect, useState } from 'react'

export interface SessionUser {
  id: string
  email: string
  name: string
  picture: string | null
}

export interface SessionState {
  loading: boolean
  /** Giriş sistemi sunucuda kurulu mu (kurulu değilse üretim girişsiz açıktır). */
  authRequired: boolean
  user: SessionUser | null
}

let sessionPromise: Promise<Omit<SessionState, 'loading'>> | null = null

function fetchSession(): Promise<Omit<SessionState, 'loading'>> {
  if (!sessionPromise) {
    sessionPromise = fetch('/api/auth/me', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : { authRequired: false, user: null }))
      .then((d) => ({ authRequired: Boolean(d?.authRequired), user: d?.user ?? null }))
      .catch(() => {
        sessionPromise = null
        return { authRequired: false, user: null }
      })
  }
  return sessionPromise
}

export function useSession(): SessionState {
  const [state, setState] = useState<SessionState>({ loading: true, authRequired: false, user: null })
  useEffect(() => {
    let active = true
    fetchSession().then((s) => active && setState({ loading: false, ...s }))
    return () => {
      active = false
    }
  }, [])
  return state
}

export async function logout(): Promise<void> {
  await fetch('/api/auth/logout', { method: 'POST' }).catch(() => undefined)
  sessionPromise = null
  window.location.href = '/'
}

/** Yalnız aynı sitedeki bir yola dönüşe izin verir (açık yönlendirme açığını önler). */
export function safeNextPath(value: string | null | undefined): string {
  if (!value || !value.startsWith('/') || value.startsWith('//') || value.includes('\\')) {
    return '/create-podcast'
  }
  return value
}

export function loginHref(next: string): string {
  return `/giris?next=${encodeURIComponent(safeNextPath(next))}`
}

// --- Google Identity Services ---

interface GoogleCredentialResponse {
  credential: string
}

interface GoogleIdApi {
  initialize(options: {
    client_id: string
    callback: (response: GoogleCredentialResponse) => void
    ux_mode?: 'popup' | 'redirect'
    auto_select?: boolean
    itp_support?: boolean
  }): void
  renderButton(parent: HTMLElement, options: Record<string, string | number>): void
}

declare global {
  interface Window {
    google?: { accounts?: { id?: GoogleIdApi } }
  }
}

const GIS_SRC = 'https://accounts.google.com/gsi/client'

export function loadGoogleIdentity(): Promise<GoogleIdApi> {
  return new Promise((resolve, reject) => {
    if (window.google?.accounts?.id) {
      resolve(window.google.accounts.id)
      return
    }
    let script = document.getElementById('gsi-script') as HTMLScriptElement | null
    if (!script) {
      script = document.createElement('script')
      script.id = 'gsi-script'
      script.src = GIS_SRC
      script.async = true
      script.defer = true
      document.head.appendChild(script)
    }
    script.addEventListener('load', () => {
      if (window.google?.accounts?.id) resolve(window.google.accounts.id)
      else reject(new Error('Google giriş betiği yüklenemedi'))
    })
    script.addEventListener('error', () => reject(new Error('Google giriş betiği yüklenemedi')))
  })
}

export async function signInWithGoogleCredential(credential: string): Promise<SessionUser> {
  const response = await fetch('/api/auth/google', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ credential }),
  })
  const data = await response.json().catch(() => ({}))
  if (!response.ok) {
    throw new Error(data?.error || 'Giriş yapılamadı.')
  }
  sessionPromise = null
  return data.user as SessionUser
}

// --- E-posta/şifre ---

export interface AuthConfig {
  enabled: boolean
  clientId: string | null
  email: { login: boolean; register: boolean }
}

let configPromise: Promise<AuthConfig> | null = null

export function fetchAuthConfig(): Promise<AuthConfig> {
  if (!configPromise) {
    configPromise = fetch('/api/auth/google/config', { cache: 'no-store' })
      .then((r) => r.json())
      .then((d) => ({
        enabled: Boolean(d?.enabled),
        clientId: typeof d?.clientId === 'string' ? d.clientId : null,
        email: { login: Boolean(d?.email?.login), register: Boolean(d?.email?.register) },
      }))
      .catch(() => {
        configPromise = null
        return { enabled: false, clientId: null, email: { login: false, register: false } }
      })
  }
  return configPromise
}

export class AuthRequestError extends Error {
  constructor(message: string, readonly code?: string) {
    super(message)
  }
}

/** E-posta/şifre uçlarına POST; hata mesajı sunucudan gelir (Türkçe, kullanıcıya gösterilebilir). */
export async function postAuth<T = { message?: string; user?: SessionUser }>(path: string, body: Record<string, string>): Promise<T> {
  const response = await fetch(`/api/auth/${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  const data = await response.json().catch(() => ({}))
  if (!response.ok) {
    throw new AuthRequestError(data?.error || 'İşlem yapılamadı. Lütfen tekrar dene.', data?.code)
  }
  sessionPromise = null
  return data as T
}
