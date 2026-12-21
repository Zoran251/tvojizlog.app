'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Eye, EyeOff } from 'lucide-react'
import { authPasswordViaApi } from '@/lib/auth-via-api'
import { formatAuthError } from '@/lib/format-auth-error'
import { supabase } from '@/lib/supabase'
import { waitForClientSession } from '@/lib/wait-client-session'
import { GoogleAuthButton } from '@/components/google-auth-button'
import { BrandLogo } from '@/components/brand-logo'

const ADMIN_EMAIL = 'zorandostica2@gmail.com'

export default function AdminLoginPage() {
  const router = useRouter()
  const [checking, setChecking] = useState(true)
  const [loading, setLoading] = useState(false)
  const [greska, setGreska] = useState('')
  const [email, setEmail] = useState('')
  const [lozinka, setLozinka] = useState('')
  const [prikaziLozinku, setPrikaziLozinku] = useState(false)

  useEffect(() => {
    let cancelled = false
    const checkExisting = async () => {
      try {
        const session = await waitForClientSession()
        if (cancelled || !session?.access_token) return
        const meRes = await fetch('/api/admin/me', {
          headers: { Authorization: `Bearer ${session.access_token}` },
        })
        if (!meRes.ok) return
        const meJson = (await meRes.json().catch(() => ({}))) as { is_admin?: boolean }
        if (!cancelled && meJson.is_admin) {
          router.replace('/admin')
        }
      } finally {
        if (!cancelled) setChecking(false)
      }
    }
    void checkExisting()
    return () => {
      cancelled = true
    }
  }, [router])

  const signOutUnauthorized = async () => {
    await Promise.allSettled([
      supabase.auth.signOut({ scope: 'local' }),
      fetch('/api/auth/signout', { method: 'POST' }),
    ])
  }

  const handleLogin = async () => {
    const normalizedEmail = email.trim().toLowerCase()
    if (!normalizedEmail || !lozinka) {
      setGreska('Unesite admin email i lozinku.')
      return
    }
    if (normalizedEmail !== ADMIN_EMAIL) {
      setGreska(`Pristup admin panelu je dozvoljen isključivo za ${ADMIN_EMAIL}.`)
      return
    }

    setLoading(true)
    setGreska('')

    const r = await authPasswordViaApi('signin', normalizedEmail, lozinka)
    if (r.error) {
      setGreska(formatAuthError(r.error, 'salon-login'))
      setLoading(false)
      return
    }

    const session = await waitForClientSession()
    if (!session?.access_token) {
      setGreska('Prijava nije završila sesiju. Pokušajte ponovo.')
      setLoading(false)
      return
    }

    const meRes = await fetch('/api/admin/me', {
      headers: { Authorization: `Bearer ${session.access_token}` },
    }).catch(() => null)
    const meJson = meRes?.ok
      ? ((await meRes.json().catch(() => ({}))) as { is_admin?: boolean })
      : null

    if (!meJson?.is_admin) {
      await signOutUnauthorized()
      setGreska(
        `Nalog nije autorizovan za admin panel. Provjerite da je ${ADMIN_EMAIL} potvrđen i aktivan u tabeli admin.`,
      )
      setLoading(false)
      return
    }

    router.replace('/admin')
  }

  if (checking) {
    return (
      <main className="min-h-screen bg-[#0a0a0a] text-[#f5f0e8] flex items-center justify-center p-6">
        <p className="text-sm text-[#f5f0e8]/55">Provjera admin sesije…</p>
      </main>
    )
  }

  return (
    <main className="min-h-screen bg-[#0a0a0a] text-[#f5f0e8] flex flex-col items-center justify-center px-4 py-10">
      <div className="w-full max-w-md rounded-3xl border border-[#d4af37]/25 bg-[#111111] p-7 sm:p-9 shadow-[0_24px_64px_rgba(0,0,0,0.6)]">
        <div className="text-center mb-7">
          <div className="mb-4 flex justify-center">
            <BrandLogo variant="card" showText={false} />
          </div>
          <h1 className="text-2xl font-semibold text-[#f5f0e8]">Admin prijava</h1>
          <p className="mt-1.5 text-sm text-[#f5f0e8]/50">
            Zatvoreni pristup isključivo za <span className="text-[#d4af37]">{ADMIN_EMAIL}</span>
          </p>
        </div>

        <div className="space-y-4 mb-5">
          <div>
            <label className="block text-[11px] uppercase tracking-wider text-[#f5f0e8]/45 mb-1.5">
              Admin email
            </label>
            <input
              name="email"
              type="email"
              autoComplete="email"
              placeholder={ADMIN_EMAIL}
              value={email}
              onChange={(e) => {
                setEmail(e.target.value)
                setGreska('')
              }}
              className="w-full rounded-xl border border-[#d4af37]/25 bg-[#1a1a1a] px-4 py-3 text-sm text-[#f5f0e8] placeholder:text-[#f5f0e8]/30 focus:outline-none focus:border-[#d4af37]/70"
            />
          </div>
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="block text-[11px] uppercase tracking-wider text-[#f5f0e8]/45">
                Lozinka
              </label>
              <Link
                href="/zaboravljena-lozinka"
                className="text-xs text-[#d4af37]/80 hover:text-[#d4af37] transition-colors"
              >
                Zaboravljena lozinka?
              </Link>
            </div>
            <div className="relative">
              <input
                name="lozinka"
                type={prikaziLozinku ? 'text' : 'password'}
                autoComplete="current-password"
                placeholder="Vaša admin lozinka"
                value={lozinka}
                onChange={(e) => {
                  setLozinka(e.target.value)
                  setGreska('')
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') void handleLogin()
                }}
                className="w-full rounded-xl border border-[#d4af37]/25 bg-[#1a1a1a] pl-4 pr-11 py-3 text-sm text-[#f5f0e8] placeholder:text-[#f5f0e8]/30 focus:outline-none focus:border-[#d4af37]/70"
              />
              <button
                type="button"
                onClick={() => setPrikaziLozinku((prev) => !prev)}
                aria-label={prikaziLozinku ? 'Sakrij lozinku' : 'Prikaži lozinku'}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[#f5f0e8]/50 hover:text-[#d4af37] transition-colors cursor-pointer"
              >
                {prikaziLozinku ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>
        </div>

        {greska && (
          <div
            role="alert"
            className="mb-4 rounded-xl border border-red-500/35 bg-red-500/10 px-4 py-3 text-xs sm:text-sm text-red-300"
          >
            {greska}
          </div>
        )}

        <button
          type="button"
          disabled={loading}
          onClick={() => void handleLogin()}
          className="w-full rounded-2xl bg-gradient-to-br from-[#d4af37] to-[#b8960c] py-3.5 text-sm font-semibold text-[#0a0a0a] transition-opacity hover:opacity-95 disabled:opacity-60 cursor-pointer"
        >
          {loading ? 'Prijava u toku…' : 'Prijavi se u Admin panel →'}
        </button>

        <div className="flex items-center gap-3 my-5">
          <div className="flex-1 h-px bg-white/10" />
          <span className="text-xs text-[#f5f0e8]/30">ili</span>
          <div className="flex-1 h-px bg-white/10" />
        </div>

        <GoogleAuthButton
          intent="admin"
          nextPath="/admin"
          label="Nastavi sa Google-om"
          onError={(msg) => setGreska(msg)}
        />
      </div>
    </main>
  )
}
