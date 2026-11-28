'use client'

import { useEffect, useRef, useState } from 'react'
import { loadGoogleIdentity, signInWithGoogleCredential } from '@/services/auth-client'

/** "Google ile devam et" düğmesi (Google Identity Services, iframe). Giriş başarılıysa onSuccess çağrılır. */
export function GoogleButton({ clientId, onSuccess, onError }: {
  clientId: string
  onSuccess: () => void
  onError: (message: string) => void
}) {
  const ref = useRef<HTMLDivElement>(null)
  const [state, setState] = useState<'loading' | 'ready' | 'signing-in'>('loading')

  useEffect(() => {
    let cancelled = false
    loadGoogleIdentity()
      .then((google) => {
        if (cancelled || !ref.current) return
        google.initialize({
          client_id: clientId,
          ux_mode: 'popup',
          itp_support: true,
          callback: async ({ credential }) => {
            setState('signing-in')
            try {
              await signInWithGoogleCredential(credential)
              onSuccess()
            } catch (error) {
              onError(error instanceof Error ? error.message : 'Google ile giriş yapılamadı.')
              setState('ready')
            }
          },
        })
        google.renderButton(ref.current, {
          type: 'standard', theme: 'filled_black', size: 'large', shape: 'pill',
          text: 'continue_with', logo_alignment: 'left', locale: 'tr', width: 300,
        })
        setState('ready')
      })
      .catch(() => !cancelled && onError('Google giriş düğmesi yüklenemedi. Sayfayı yenileyip tekrar dene.'))
    return () => {
      cancelled = true
    }
    // onSuccess/onError her çizimde yeniden oluşur; düğme bir kez kurulmalı.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clientId])

  return (
    <div className="flex min-h-[44px] flex-col items-center justify-center">
      {state !== 'ready' && (
        <p className="text-sm text-gray-400" role="status">
          {state === 'loading' ? 'Google girişi hazırlanıyor…' : 'Giriş yapılıyor…'}
        </p>
      )}
      <div ref={ref} className={state === 'ready' ? '' : 'hidden'} />
    </div>
  )
}

export function OrDivider() {
  return (
    <div className="my-6 flex items-center gap-3 text-xs uppercase tracking-widest text-gray-400" aria-hidden="true">
      <span className="h-px flex-1 bg-border" />ya da<span className="h-px flex-1 bg-border" />
    </div>
  )
}
