'use client'

import type { CSSProperties } from 'react'
import { Suspense, useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { authPasswordViaApi } from '@/lib/auth-via-api'
import { APP_ROLE_KEY, getAppRole } from '@/lib/user-role'
import { getSafeNextPath, isSalonPublicPath, parseSalonSlugFromPath } from '@/lib/safe-next-path'
import { formatAuthError } from '@/lib/format-auth-error'
import { supabase } from '@/lib/supabase'
import { waitForClientSession } from '@/lib/wait-client-session'
import { GoogleAuthButton } from '@/components/google-auth-button'
import { BrandLogo } from '@/components/brand-logo'

async function linkKupacNaSalon(params: {
  salonId: string
  ime: string
  telefon: string
  email: string
}): Promise<{ ok: boolean; error?: string }> {
  const { data: sessionData } = await supabase.auth.getSession()
  const token = sessionData.session?.access_token
  if (!token) return { ok: false, error: 'Nema sesije.' }

  const res = await fetch('/api/clients/link', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      salon_id: params.salonId,
      ime: params.ime,
      telefon: params.telefon,
      email: params.email,
    }),
  })
  const data = (await res.json()) as { error?: string }
  if (!res.ok || data.error) return { ok: false, error: data.error || 'Povezivanje nije uspjelo.' }
  return { ok: true }
}

function buildCustomerNextUrl(nextPath: string): string {
  if (!isSalonPublicPath(nextPath)) return nextPath
  return `${nextPath}?zakazi=1#salon-zakazivanje-forma`
}

function KupacRegistracijaForm() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const nextPath = getSafeNextPath(searchParams.get('next'))
  const googleParam = searchParams.get('google') === '1'

  const [loading, setLoading] = useState(false)
  const [greska, setGreska] = useState('')
  const [googleSession, setGoogleSession] = useState<{ userId: string; email: string } | null>(null)
  const [forma, setForma] = useState({ ime: '', telefon: '', email: '', lozinka: '' })

  useEffect(() => {
    let cancelled = false

    const hydrateActiveCustomer = async () => {
      const session = googleParam ? await waitForClientSession(10, 80) : (await supabase.auth.getSession()).data.session
      if (cancelled || !session?.user) return

      const meta = (session.user.user_metadata || {}) as Record<string, unknown>
      const googleName =
        (typeof meta.full_name === 'string' && meta.full_name.trim()) ||
        (typeof meta.name === 'string' && meta.name.trim()) ||
        ''
      const googleEmail = (session.user.email || '').trim()

      const { data: existingKupac } = await supabase
        .from('kupac_nalozi')
        .select('ime, telefon')
        .eq('auth_user_id', session.user.id)
        .maybeSingle()

      if (cancelled) return

      const existingPhone = typeof existingKupac?.telefon === 'string' ? existingKupac.telefon.trim() : ''
      if (existingPhone.length >= 5) {
        const slug = parseSalonSlugFromPath(nextPath)
        if (slug) {
          let salonIdForLink: string | null = null
          const pubSalon = await supabase
            .from('saloni_public' as 'saloni')
            .select('id')
            .eq('slug', slug)
            .maybeSingle()
          if (!pubSalon.error && pubSalon.data?.id) {
            salonIdForLink = pubSalon.data.id
          } else {
            const { data: salonRow } = await supabase.from('saloni').select('id').eq('slug', slug).maybeSingle()
            if (salonRow?.id) {
              salonIdForLink = salonRow.id
            } else {
              const res = await fetch(`/api/salon/resolve?slug=${encodeURIComponent(slug)}`).catch(() => null)
              if (res?.ok) {
                const resolved = (await res.json().catch(() => null)) as { id?: string } | null
                if (resolved?.id) salonIdForLink = resolved.id
              }
            }
          }
          if (salonIdForLink) {
            await linkKupacNaSalon({
              salonId: salonIdForLink,
              ime: (typeof existingKupac?.ime === 'string' && existingKupac.ime.trim()) || googleName || 'Klijent',
              telefon: existingPhone,
              email: googleEmail,
            })
          }
        }
        router.replace(buildCustomerNextUrl(nextPath))
        router.refresh()
        return
      }

      setGoogleSession({ userId: session.user.id, email: googleEmail })
      setForma((prev) => ({
        ...prev,
        ime: prev.ime || (typeof existingKupac?.ime === 'string' ? existingKupac.ime : '') || googleName,
        email: prev.email || googleEmail,
      }))
    }

    void hydrateActiveCustomer()
    return () => {
      cancelled = true
    }
  }, [googleParam, nextPath, router])

  const handleUseAnotherCustomerAccount = async () => {
    await supabase.auth.signOut({ scope: 'local' })
    setGoogleSession(null)
    setForma({ ime: '', telefon: '', email: '', lozinka: '' })
  }

  const handleSubmit = async () => {
    const ime = forma.ime.trim()
    const telefon = forma.telefon.trim()

    if (!ime) {
      setGreska('Unesite ime i prezime.')
      return
    }
    if (telefon.length < 5) {
      setGreska('Unesite ispravan broj telefona.')
      return
    }

    let email = forma.email.trim()
    if (!googleSession && (!email || !forma.lozinka)) {
      setGreska('Email, telefon i lozinka su obavezni.')
      return
    }

    setLoading(true)
    setGreska('')

    let activeUser: { id: string; email?: string; user_metadata?: Record<string, unknown> } | null = null

    if (googleSession) {
      const session = await waitForClientSession()
      if (!session?.user) {
        setGreska('Google sesija je istekla. Pokušajte ponovo putem Google prijave.')
        setLoading(false)
        return
      }
      activeUser = session.user
      email = (session.user.email || googleSession.email).trim()
    } else {
      const r = await authPasswordViaApi('signup', email, forma.lozinka, { app_role: 'customer' })
      if (r.error) {
        setGreska(formatAuthError(r.error))
        setLoading(false)
        return
      }

      const signInAgain = await authPasswordViaApi('signin', email, forma.lozinka, {
        auth_context: 'customer',
      })
      if (signInAgain.error) {
        setGreska(
          formatAuthError(signInAgain.error) +
            ' Ako je potrebna potvrda emaila, potvrdi pa se prijavi na „Prijava kupca”.',
        )
        setLoading(false)
        return
      }

      const session = await waitForClientSession()
      if (!session) {
        setGreska('Registracija nije završila sesiju u pregledniku. Pokušaj ponovo ili potvrdi email.')
        setLoading(false)
        return
      }

      const { data: userData } = await supabase.auth.getUser()
      activeUser = userData.user
    }

    const u = activeUser
    if (!u?.id) {
      setGreska('Korisnik nije dostupan nakon registracije. Pokušaj ponovo.')
      setLoading(false)
      return
    }

    // Javna tabela kupac_nalozi — svi signup podaci kupca (pored auth.users).
    const { error: kupacTabErr } = await supabase.from('kupac_nalozi').upsert(
      {
        auth_user_id: u.id,
        email,
        ime,
        telefon,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'auth_user_id' },
    )
    if (kupacTabErr) {
      setGreska(
        kupacTabErr.message.includes('relation') || kupacTabErr.message.includes('does not exist')
          ? 'U Supabase pokreni migraciju za tabelu kupac_nalozi (db/migrations/2026-04-18_kupac_nalozi.sql).'
          : kupacTabErr.message,
      )
      setLoading(false)
      return
    }

    const slug = parseSalonSlugFromPath(nextPath)
    if (slug) {
      let salonIdForLink: string | null = null
      const pubSalon = await supabase
        .from('saloni_public' as 'saloni')
        .select('id')
        .eq('slug', slug)
        .maybeSingle()
      if (!pubSalon.error && pubSalon.data?.id) {
        salonIdForLink = pubSalon.data.id
      } else {
        const { data: salonRow, error: salonErr } = await supabase.from('saloni').select('id').eq('slug', slug).maybeSingle()
        if (!salonErr && salonRow?.id) {
          salonIdForLink = salonRow.id
        } else {
          const res = await fetch(`/api/salon/resolve?slug=${encodeURIComponent(slug)}`).catch(() => null)
          if (res?.ok) {
            const resolved = (await res.json().catch(() => null)) as { id?: string } | null
            if (resolved?.id) salonIdForLink = resolved.id
          }
        }
      }
      if (salonIdForLink) {
        const link = await linkKupacNaSalon({
          salonId: salonIdForLink,
          ime,
          telefon,
          email,
        })
        if (!link.ok) {
          setGreska(link.error || 'Kupac je sačuvan, ali povezivanje sa salonom nije uspjelo.')
          setLoading(false)
          return
        }
      }
    }

    if (u && getAppRole(u) !== 'salon_owner') {
      await supabase.auth.updateUser({ data: { [APP_ROLE_KEY]: 'customer' } })
    }

    router.replace(buildCustomerNextUrl(nextPath))
    router.refresh()
  }

  return (
    <div
      className="kupac-auth-card"
      style={{
        width: '100%',
        maxWidth: 440,
        background: '#111',
        border: '0.5px solid rgba(212,175,55,.2)',
        borderRadius: 24,
        padding: 40,
        animation: 'fadeUp .6s ease',
      }}
    >
      <div style={{ textAlign: 'center', marginBottom: 28 }}>
        <div
          style={{
            width: 56,
            height: 56,
            background: 'linear-gradient(135deg,#d4af37,#b8960c)',
            borderRadius: 16,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: 24,
            margin: '0 auto 16px',
          }}
        >
          ✨
        </div>
        <h1 style={{ fontSize: 26, fontWeight: 500, color: '#f5f0e8', marginBottom: 8 }}>
          {googleSession ? 'Dopuni profil kupca' : 'Registracija kupca'}
        </h1>
        <p style={{ fontSize: 14, color: 'rgba(245,240,232,.45)' }}>
          {googleSession
            ? 'Još samo ime i broj telefona za zakazivanje termina'
            : 'Nalog za zakazivanje i praćenje termina'}
        </p>
      </div>

      {!googleSession ? (
        <div style={{ marginBottom: 20 }}>
          <GoogleAuthButton
            intent="customer"
            nextPath={nextPath}
            label="Registruj se sa Google-om"
            onError={(msg) => setGreska(msg)}
          />
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, margin: '18px 0 0' }}>
            <div style={{ flex: 1, height: '0.5px', background: 'rgba(255,255,255,.1)' }} />
            <span style={{ fontSize: 12, color: 'rgba(245,240,232,.35)' }}>ili putem emaila</span>
            <div style={{ flex: 1, height: '0.5px', background: 'rgba(255,255,255,.1)' }} />
          </div>
        </div>
      ) : (
        <div
          style={{
            background: 'rgba(212,175,55,.08)',
            border: '0.5px solid rgba(212,175,55,.28)',
            borderRadius: 12,
            padding: '12px 14px',
            marginBottom: 18,
            fontSize: 13,
            color: 'rgba(245,240,232,.85)',
          }}
        >
          Povezan nalog: <span style={{ color: '#d4af37', fontWeight: 500 }}>{googleSession.email}</span>{' '}
          <button
            type="button"
            onClick={() => void handleUseAnotherCustomerAccount()}
            style={{
              background: 'none',
              border: 'none',
              color: 'rgba(245,240,232,.65)',
              textDecoration: 'underline',
              cursor: 'pointer',
              fontSize: 12,
              padding: 0,
            }}
          >
            Koristi drugi email
          </button>
        </div>
      )}

      <div style={{ display: 'flex', flexDirection: 'column', gap: 14, marginBottom: 24 }}>
        <div>
          <label style={{ fontSize: 12, color: 'rgba(245,240,232,.4)', display: 'block', marginBottom: 6 }}>IME I PREZIME</label>
          <input
            placeholder="Ana Marković"
            value={forma.ime}
            onChange={(e) => setForma({ ...forma, ime: e.target.value })}
            style={inputStyle}
          />
        </div>
        <div>
          <label style={{ fontSize: 12, color: 'rgba(245,240,232,.4)', display: 'block', marginBottom: 6 }}>TELEFON</label>
          <input
            type="tel"
            placeholder="+381 60 000 000"
            value={forma.telefon}
            onChange={(e) => setForma({ ...forma, telefon: e.target.value })}
            style={inputStyle}
          />
        </div>
        {!googleSession && (
          <>
            <div>
              <label style={{ fontSize: 12, color: 'rgba(245,240,232,.4)', display: 'block', marginBottom: 6 }}>EMAIL</label>
              <input
                type="email"
                autoComplete="email"
                placeholder="vas@email.com"
                value={forma.email}
                onChange={(e) => setForma({ ...forma, email: e.target.value })}
                style={inputStyle}
              />
            </div>
            <div>
              <label style={{ fontSize: 12, color: 'rgba(245,240,232,.4)', display: 'block', marginBottom: 6 }}>LOZINKA</label>
              <input
                type="password"
                autoComplete="new-password"
                placeholder="min. 8 znakova (slovo i broj)"
                value={forma.lozinka}
                onChange={(e) => setForma({ ...forma, lozinka: e.target.value })}
                style={inputStyle}
              />
            </div>
          </>
        )}
      </div>

      {greska && (
        <div
          role="alert"
          style={{
            background: 'rgba(220,50,50,.1)',
            border: '0.5px solid rgba(220,50,50,.3)',
            borderRadius: 10,
            padding: '12px 16px',
            marginBottom: 16,
            fontSize: 13,
            color: '#ff6b6b',
          }}
        >
          <span aria-hidden="true">⚠️ </span>{greska}
        </div>
      )}

      <button
        type="button"
        disabled={loading}
        onClick={() => void handleSubmit()}
        style={{
          width: '100%',
          padding: 16,
          borderRadius: 16,
          background: 'linear-gradient(135deg,#d4af37,#b8960c)',
          color: '#0a0a0a',
          fontSize: 16,
          fontWeight: 600,
          border: 'none',
          cursor: loading ? 'not-allowed' : 'pointer',
          opacity: loading ? 0.65 : 1,
          fontFamily: 'sans-serif',
        }}
      >
        {loading
          ? 'Čuvamo podatke…'
          : googleSession
            ? isSalonPublicPath(nextPath)
              ? 'Sačuvaj i zakaži termin →'
              : 'Sačuvaj i nastavi →'
            : 'Kreiraj kupčki nalog'}
      </button>

      {!googleSession && (
        <p style={{ marginTop: 20, fontSize: 13, color: 'rgba(245,240,232,.4)', textAlign: 'center' }}>
          Već imate nalog?{' '}
          <Link href={`/kupac/prijava?next=${encodeURIComponent(nextPath)}`} style={{ color: '#d4af37' }}>
            Prijavite se
          </Link>
        </p>
      )}
    </div>
  )
}

const inputStyle: CSSProperties = {
  width: '100%',
  fontSize: 15,
  background: '#1a1a1a',
  border: '0.5px solid rgba(212,175,55,.2)',
  color: '#f5f0e8',
  padding: '14px 16px',
  borderRadius: 12,
  outline: 'none',
  fontFamily: 'sans-serif',
}

export default function KupacRegistracijaPage() {
  return (
    <main
      style={{
        background: '#0a0a0a',
        minHeight: '100vh',
        color: '#f5f0e8',
        fontFamily: 'sans-serif',
        display: 'flex',
        flexDirection: 'column',
      }}
    >
      <style>{`
        @keyframes fadeUp{from{opacity:0;transform:translateY(16px)}to{opacity:1;transform:translateY(0)}}
        @keyframes shimmer{0%{background-position:-200% center}100%{background-position:200% center}}
        *{box-sizing:border-box}
        @media(max-width:768px){
          .auth-nav{padding:14px 16px!important;gap:10px}
          .auth-wrap{padding:20px 14px!important}
          .kupac-auth-card{padding:24px 18px!important;border-radius:18px!important}
          .kupac-auth-card h1{font-size:22px!important}
          .kupac-auth-card input{font-size:16px!important}
        }
      `}</style>
      <nav
        className="auth-nav"
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          padding: '18px 48px',
          borderBottom: '0.5px solid rgba(212,175,55,.2)',
          background: 'rgba(10,10,10,.97)',
          position: 'sticky',
          top: 0,
          zIndex: 100,
        }}
      >
        <Link href="/" style={{ textDecoration: 'none' }}>
          <BrandLogo variant="nav" />
        </Link>
        <span style={{ fontSize: 12, color: 'rgba(245,240,232,.35)' }}>Kupac</span>
      </nav>

      <div className="auth-wrap" style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '40px 20px' }}>
        <Suspense fallback={<div style={{ color: 'rgba(245,240,232,.5)', fontSize: 14 }}>Učitavanje…</div>}>
          <KupacRegistracijaForm />
        </Suspense>
      </div>
    </main>
  )
}
