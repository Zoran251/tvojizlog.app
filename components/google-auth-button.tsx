'use client'

import { useState } from 'react'
import { supabase } from '@/lib/supabase'
import { getSafeNextPath, isSalonPublicPath } from '@/lib/safe-next-path'
import { getPublicSiteBase } from '@/lib/public-site-url'

export type GoogleAuthIntent = 'salon' | 'customer' | 'admin'

type GoogleAuthButtonProps = {
  intent: GoogleAuthIntent
  nextPath?: string
  referalKod?: string
  label?: string
  variant?: 'full' | 'compact'
  disabled?: boolean
  onError?: (message: string) => void
  onBeforeRedirect?: () => void
}

function GoogleIcon({ size = 18 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      aria-hidden="true"
      style={{ flexShrink: 0, display: 'block' }}
    >
      <path
        fill="#4285F4"
        d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
      />
    </svg>
  )
}

export function GoogleAuthButton({
  intent,
  nextPath,
  referalKod,
  label = 'Nastavi sa Google-om',
  variant = 'full',
  disabled = false,
  onError,
  onBeforeRedirect,
}: GoogleAuthButtonProps) {
  const [loading, setLoading] = useState(false)
  const [hovered, setHovered] = useState(false)

  const handleClick = async () => {
    if (loading || disabled) return
    setLoading(true)
    onBeforeRedirect?.()

    try {
      const host = window.location.hostname.toLowerCase()
      const isLocal = host === 'localhost' || host === '127.0.0.1' || host === '0.0.0.0' || host === '::1'
      const origin = isLocal ? window.location.origin : getPublicSiteBase()
      const cbUrl = new URL('/auth/callback', origin)
      cbUrl.searchParams.set('intent', intent)

      const safeNext = getSafeNextPath(nextPath)
      if (safeNext && safeNext !== '/') {
        cbUrl.searchParams.set('next', safeNext)
      }

      if (intent === 'salon' && referalKod?.trim()) {
        cbUrl.searchParams.set('ref', referalKod.trim().slice(0, 32))
      }

      if (intent === 'customer' && isSalonPublicPath(safeNext)) {
        cbUrl.searchParams.set('zakazi', '1')
      }

      const { data, error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: cbUrl.toString(),
          queryParams: {
            prompt: 'select_account',
          },
        },
      })

      if (error) {
        onError?.(error.message || 'Google prijava trenutno nije dostupna.')
        setLoading(false)
        return
      }

      if (!data?.url) {
        onError?.('Google prijava nije vratila preusmjerenje. Provjerite Supabase Google provider podešavanja.')
        setLoading(false)
      }
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Greška pri pokretanju Google prijave.'
      onError?.(msg)
      setLoading(false)
    }
  }

  const isCompact = variant === 'compact'

  return (
    <button
      type="button"
      disabled={loading || disabled}
      onClick={() => void handleClick()}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      aria-label={label}
      style={{
        width: '100%',
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        gap: isCompact ? 9 : 11,
        padding: isCompact ? '10px 14px' : '13px 18px',
        minHeight: isCompact ? 40 : 48,
        borderRadius: isCompact ? 10 : 14,
        backgroundColor: hovered && !loading && !disabled ? '#f8f9fa' : '#ffffff',
        color: '#1f1f1f',
        border: '1px solid #dadce0',
        boxShadow:
          hovered && !loading && !disabled
            ? '0 1px 3px rgba(0, 0, 0, 0.24)'
            : '0 1px 2px rgba(0, 0, 0, 0.12)',
        fontSize: isCompact ? 13 : 15,
        fontWeight: 500,
        fontFamily: 'sans-serif',
        lineHeight: 1.2,
        whiteSpace: 'nowrap',
        cursor: loading || disabled ? 'not-allowed' : 'pointer',
        opacity: loading || disabled ? 0.65 : 1,
        transition: 'background-color 150ms ease, box-shadow 150ms ease, opacity 150ms ease',
      }}
    >
      <GoogleIcon size={isCompact ? 16 : 18} />
      <span>{loading ? 'Povezivanje…' : label}</span>
    </button>
  )
}
