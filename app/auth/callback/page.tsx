'use client'

import { Suspense, useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { supabase } from '@/lib/supabase'
import { getSafeNextPath, parseSalonSlugFromPath } from '@/lib/safe-next-path'
import { waitForClientSession } from '@/lib/wait-client-session'
import type { AppealSummary, BlacklistStatus } from '@/lib/blacklist'
import { BrandLogo } from '@/components/brand-logo'

const BLACKLIST_NOTICE_KEY = 'salonpro_google_blacklist_notice'

type OAuthSessionResponse = {
  ok?: boolean
  error?: string
  is_admin?: boolean
  has_salon?: boolean
  has_customer_profile?: boolean
  kupac_ime?: string | null
  kupac_telefon?: string | null
  role_conflict?: 'customer_account' | null
  blacklist_status?: BlacklistStatus | null
  appeal_token?: string | null
  latest_appeal?: AppealSummary | null
}

function appendZakaziDestination(nextPath: string): string {
  if (!nextPath.startsWith('/salon/')) return nextPath
  return `${nextPath}?zakazi=1#salon-zakazivanje-forma`
}

function AuthCallbackInner() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const [greska, setGreska] = useState('')
  const [statusPoruka, setStatusPoruka] = useState('Dovršavamo Google prijavu…')

  const rawNext = searchParams.get('next')
  const nextPath = getSafeNextPath(rawNext)
  const rawIntent = searchParams.get('intent')
  const intent: 'salon' | 'customer' =
    rawIntent === 'customer' || nextPath.startsWith('/salon/') || nextPath.startsWith('/kupac')
      ? 'customer'
      : 'salon'
  const refKod = (searchParams.get('ref') ?? '').trim().slice(0, 32)
  const oauthError = searchParams.get('error')
  const oauthErrorDesc = searchParams.get('error_description')
  const code = searchParams.get('code')

  useEffect(() => {
    let cancelled = false

    const run = async () => {
      if (oauthError) {
        if (!cancelled) {
          setGreska(
            oauthError === 'access_denied'
              ? 'Google prijava je otkazana.'
              : oauthErrorDesc || 'Google autentifikacija nije uspjela.',
          )
        }
        return
      }

      let session = await waitForClientSession(8, 80)

      if (!session && code) {
        const { data: exchanged, error: exErr } = await supabase.auth.exchangeCodeForSession(code)
        if (!exErr && exchanged.session) {
          session = exchanged.session
        } else {
          // detectSessionInUrl je možda već zamijenio code paralelno
          session = await waitForClientSession(12, 100)
        }
      }

      if (cancelled) return

      if (!session) {
        setGreska('Google sesija nije pronađena ili je istekla. Pokušajte ponovo.')
        return
      }

      setStatusPoruka('Provjeravamo nalog i podešavanja…')

      const syncRes = await fetch('/api/auth/oauth-session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          access_token: session.access_token,
          refresh_token: session.refresh_token,
          expires_in: session.expires_in,
          intent,
        }),
      })

      const data = (await syncRes.json().catch(() => ({}))) as OAuthSessionResponse
      if (cancelled) return

      if (syncRes.status === 403 && intent === 'customer') {
        try {
          window.sessionStorage.setItem(
            BLACKLIST_NOTICE_KEY,
            JSON.stringify({
              error: data.error || 'Pristup je blokiran.',
              blacklist_status: data.blacklist_status ?? null,
              appeal_token: data.appeal_token ?? null,
              latest_appeal: data.latest_appeal ?? null,
            }),
          )
        } catch {
          // ignoriši ako sessionStorage nije dostupan
        }
        await supabase.auth.signOut({ scope: 'local' })
        const blockedParams = new URLSearchParams({ blocked: '1' })
        if (nextPath !== '/') blockedParams.set('next', nextPath)
        router.replace(`/kupac/prijava?${blockedParams.toString()}`)
        return
      }

      if (!syncRes.ok || !data.ok) {
        setGreska(data.error || 'Provjera Google naloga nije uspjela.')
        return
      }

      if (intent === 'salon') {
        if (data.is_admin) {
          window.location.href = '/admin'
          return
        }
        if (data.has_salon) {
          window.location.href = '/dashboard'
          return
        }
        if (data.role_conflict === 'customer_account') {
          setGreska(
            'Ovaj Google nalog je već registrovan kao nalog kupca. Za kreiranje salona koristite drugu email adresu.',
          )
          return
        }
        const regParams = new URLSearchParams({ google: '1' })
        if (refKod) regParams.set('ref', refKod)
        router.replace(`/registracija?${regParams.toString()}`)
        return
      }

      // intent === 'customer'
      if (!data.has_customer_profile) {
        const custParams = new URLSearchParams({ google: '1' })
        if (nextPath !== '/') custParams.set('next', nextPath)
        if (nextPath.startsWith('/salon/')) custParams.set('zakazi', '1')
        router.replace(`/kupac/registracija?${custParams.toString()}`)
        return
      }

      const slug = parseSalonSlugFromPath(nextPath)
      if (slug && data.kupac_telefon) {
        setStatusPoruka('Povezujemo profil sa salonom…')
        let salonId: string | null = null
        const pubSalon = await supabase
          .from('saloni_public' as 'saloni')
          .select('id')
          .eq('slug', slug)
          .maybeSingle()
        if (!pubSalon.error && pubSalon.data?.id) {
          salonId = pubSalon.data.id
        } else {
          const fallbackSalon = await supabase.from('saloni').select('id').eq('slug', slug).maybeSingle()
          if (!fallbackSalon.error && fallbackSalon.data?.id) {
            salonId = fallbackSalon.data.id
          } else {
            const res = await fetch(`/api/salon/resolve?slug=${encodeURIComponent(slug)}`).catch(() => null)
            if (res?.ok) {
              const resolved = (await res.json().catch(() => null)) as { id?: string } | null
              if (resolved?.id) salonId = resolved.id
            }
          }
        }

        if (salonId) {
          const linkRes = await fetch('/api/clients/link', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${session.access_token}`,
            },
            body: JSON.stringify({
              salon_id: salonId,
              ime: data.kupac_ime || 'Klijent',
              telefon: data.kupac_telefon,
              email: session.user?.email || '',
            }),
          })
          if (!linkRes.ok && !cancelled) {
            const linkJson = (await linkRes.json().catch(() => ({}))) as { error?: string }
            if (linkRes.status === 409) {
              setGreska(linkJson.error || 'Broj telefona je povezan sa drugim nalogom.')
              return
            }
          }
        }
      }

      if (cancelled) return
      router.replace(appendZakaziDestination(nextPath))
    }

    void run()
    return () => {
      cancelled = true
    }
  }, [code, intent, nextPath, oauthError, oauthErrorDesc, refKod, router])

  const fallbackHref =
    intent === 'customer'
      ? `/kupac/prijava${nextPath !== '/' ? `?next=${encodeURIComponent(nextPath)}` : ''}`
      : '/login'

  return (
    <main
      style={{
        background: '#0a0a0a',
        minHeight: '100vh',
        color: '#f5f0e8',
        fontFamily: 'sans-serif',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '24px',
      }}
    >
      <div
        style={{
          width: '100%',
          maxWidth: 420,
          background: '#111',
          border: '0.5px solid rgba(212,175,55,.25)',
          borderRadius: 24,
          padding: 36,
          textAlign: 'center',
        }}
      >
        <div style={{ marginBottom: 20 }}>
          <BrandLogo variant="card" />
        </div>

        {!greska ? (
          <>
            <div
              aria-hidden="true"
              style={{
                width: 36,
                height: 36,
                margin: '0 auto 18px',
                border: '3px solid rgba(212,175,55,.2)',
                borderTopColor: '#d4af37',
                borderRadius: '50%',
                animation: 'spin 0.8s linear infinite',
              }}
            />
            <style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style>
            <p style={{ fontSize: 15, color: 'rgba(245,240,232,.85)', lineHeight: 1.5 }}>{statusPoruka}</p>
          </>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div
              role="alert"
              style={{
                background: 'rgba(220,50,50,.1)',
                border: '0.5px solid rgba(220,50,50,.3)',
                borderRadius: 12,
                padding: '14px 16px',
                fontSize: 14,
                color: '#ff6b6b',
                lineHeight: 1.5,
              }}
            >
              {greska}
            </div>
            <Link
              href={fallbackHref}
              style={{
                display: 'block',
                width: '100%',
                padding: '14px 18px',
                borderRadius: 14,
                background: 'linear-gradient(135deg,#d4af37,#b8960c)',
                color: '#0a0a0a',
                fontSize: 14,
                fontWeight: 600,
                textDecoration: 'none',
              }}
            >
              Nazad na prijavu →
            </Link>
          </div>
        )}
      </div>
    </main>
  )
}

export default function AuthCallbackPage() {
  return (
    <Suspense
      fallback={
        <main
          style={{
            background: '#0a0a0a',
            minHeight: '100vh',
            color: 'rgba(245,240,232,.6)',
            fontFamily: 'sans-serif',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          Povezivanje…
        </main>
      }
    >
      <AuthCallbackInner />
    </Suspense>
  )
}
