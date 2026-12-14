'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { supabase } from '@/lib/supabase'
import { validatePasswordComplexity } from '@/lib/validation'
import { BrandLogo } from '@/components/brand-logo'

export default function ZaboravljenaLozinkaPage() {
  const router = useRouter()
  const [email, setEmail] = useState('')
  const [novaLozinka, setNovaLozinka] = useState('')
  const [potvrdaLozinke, setPotvrdaLozinke] = useState('')
  const [recoveryMode, setRecoveryMode] = useState(false)
  const [loading, setLoading] = useState(false)
  const [greska, setGreska] = useState('')
  const [uspjeh, setUspjeh] = useState('')

  useEffect(() => {
    const checkRecovery = async () => {
      const hash = typeof window !== 'undefined' ? window.location.hash : ''
      const params = typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null
      if (hash.includes('type=recovery') || params?.get('type') === 'recovery') {
        setRecoveryMode(true)
      }
      const { data } = await supabase.auth.getSession()
      if (data.session && (hash.includes('type=recovery') || params?.get('type') === 'recovery')) {
        setRecoveryMode(true)
      }
    }
    void checkRecovery()

    const { data: authSub } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'PASSWORD_RECOVERY') {
        setRecoveryMode(true)
      }
    })
    return () => {
      authSub.subscription.unsubscribe()
    }
  }, [])

  const posaljiLinkZaReset = async () => {
    setGreska('')
    setUspjeh('')
    const trimmed = email.trim()
    if (!trimmed || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      setGreska('Unesite ispravnu email adresu.')
      return
    }
    setLoading(true)
    try {
      const redirectTo =
        typeof window !== 'undefined' ? `${window.location.origin}/zaboravljena-lozinka?type=recovery` : undefined
      const { error } = await supabase.auth.resetPasswordForEmail(trimmed, {
        redirectTo,
      })
      if (error) {
        setGreska('Slanje zahtjeva nije uspjelo. Pokušajte ponovo za nekoliko minuta.')
      } else {
        setUspjeh(
          'Ako nalog sa ovom email adresom postoji, poslali smo link za resetovanje lozinke. Provjerite inbox i spam folder.',
        )
      }
    } catch {
      setGreska('Greška na mreži. Pokušajte ponovo.')
    } finally {
      setLoading(false)
    }
  }

  const sacuvajNovuLozinku = async () => {
    setGreska('')
    setUspjeh('')
    const pwErr = validatePasswordComplexity(novaLozinka)
    if (pwErr) {
      setGreska(pwErr)
      return
    }
    if (novaLozinka !== potvrdaLozinke) {
      setGreska('Lozinke se ne podudaraju.')
      return
    }
    setLoading(true)
    try {
      const { error } = await supabase.auth.updateUser({ password: novaLozinka })
      if (error) {
        setGreska('Promjena lozinke nije uspjela. Link je možda istekao — zatražite novi.')
        return
      }
      setUspjeh('Lozinka je uspješno ažurirana! Preusmjeravanje na prijavu…')
      setTimeout(() => {
        router.replace('/login')
      }, 1500)
    } catch {
      setGreska('Greška pri promjeni lozinke.')
    } finally {
      setLoading(false)
    }
  }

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
        @keyframes shimmer{0%{background-position:-200% center}100%{background-position:200% center}}
        @keyframes fadeUp{from{opacity:0;transform:translateY(20px)}to{opacity:1;transform:translateY(0)}}
        *{box-sizing:border-box;margin:0;padding:0}
        input{outline:none;width:100%;font-size:15px;background:#1a1a1a;border:0.5px solid rgba(212,175,55,.2);color:#f5f0e8;padding:14px 16px;border-radius:12px;transition:border-color .3s;font-family:sans-serif}
        input::placeholder{color:rgba(245,240,232,.3)}
        input:focus{border-color:rgba(212,175,55,.6)}
        .reset-btn{width:100%;padding:16px;border-radius:16px;background:linear-gradient(135deg,#d4af37,#b8960c);color:#0a0a0a;font-size:16px;font-weight:600;cursor:pointer;border:none;font-family:sans-serif;transition:opacity .3s}
        .reset-btn:disabled{opacity:.6;cursor:not-allowed}
        @media(max-width:768px){
          .auth-nav{padding:14px 16px!important;gap:10px;flex-wrap:wrap}
          .auth-nav-link{font-size:12px!important}
          .auth-wrap{padding:20px 14px!important}
          .reset-card{padding:24px 18px!important;border-radius:18px!important}
          input{font-size:16px!important}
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
        <Link href="/login" className="auth-nav-link" style={{ fontSize: '14px', color: 'rgba(245,240,232,.5)', textDecoration: 'none', whiteSpace: 'nowrap' }}>
          ← Nazad na prijavu
        </Link>
      </nav>

      <div className="auth-wrap" style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '40px 20px' }}>
        <div
          className="reset-card"
          style={{
            width: '100%',
            maxWidth: '440px',
            background: '#111',
            border: '0.5px solid rgba(212,175,55,.2)',
            borderRadius: '24px',
            padding: '40px',
            animation: 'fadeUp .6s ease',
          }}
        >
          <div style={{ textAlign: 'center', marginBottom: '28px' }}>
            <div
              style={{
                width: '56px',
                height: '56px',
                background: 'linear-gradient(135deg,#d4af37,#b8960c)',
                borderRadius: '16px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '24px',
                margin: '0 auto 16px',
              }}
            >
              🔑
            </div>
            <h1 style={{ fontSize: '24px', fontWeight: 500, color: '#f5f0e8', marginBottom: '8px' }}>
              {recoveryMode ? 'Postavi novu lozinku' : 'Zaboravljena lozinka'}
            </h1>
            <p style={{ fontSize: '14px', color: 'rgba(245,240,232,.45)', lineHeight: 1.55 }}>
              {recoveryMode
                ? 'Unesite novu bezbjednu lozinku za vaš Tvoj Izlog nalog.'
                : 'Unesite email adresu i poslaćemo vam link za resetovanje lozinke.'}
            </p>
          </div>

          {!recoveryMode ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <div>
                <label style={{ fontSize: '12px', color: 'rgba(245,240,232,.4)', display: 'block', marginBottom: '6px', letterSpacing: '.3px' }}>
                  EMAIL ADRESA
                </label>
                <input
                  type="email"
                  autoComplete="email"
                  placeholder="salon@email.com"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value)
                    setGreska('')
                  }}
                  onKeyDown={(e) => e.key === 'Enter' && void posaljiLinkZaReset()}
                />
              </div>

              {greska && (
                <div role="alert" style={{ background: 'rgba(220,50,50,.1)', border: '0.5px solid rgba(220,50,50,.3)', borderRadius: '10px', padding: '12px 16px', fontSize: '13px', color: '#ff6b6b' }}>
                  {greska}
                </div>
              )}

              {uspjeh && (
                <div style={{ background: 'rgba(50,200,100,.1)', border: '0.5px solid rgba(50,200,100,.3)', borderRadius: '10px', padding: '12px 16px', fontSize: '13px', color: '#4caf81', lineHeight: 1.5 }}>
                  {uspjeh}
                </div>
              )}

              <button className="reset-btn" disabled={loading} onClick={() => void posaljiLinkZaReset()}>
                {loading ? 'Slanje…' : 'Pošalji link za resetovanje →'}
              </button>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <div>
                <label style={{ fontSize: '12px', color: 'rgba(245,240,232,.4)', display: 'block', marginBottom: '6px', letterSpacing: '.3px' }}>
                  NOVA LOZINKA
                </label>
                <input
                  type="password"
                  autoComplete="new-password"
                  placeholder="Minimalno 8 znakova (slovo i broj)"
                  value={novaLozinka}
                  onChange={(e) => {
                    setNovaLozinka(e.target.value)
                    setGreska('')
                  }}
                />
              </div>
              <div>
                <label style={{ fontSize: '12px', color: 'rgba(245,240,232,.4)', display: 'block', marginBottom: '6px', letterSpacing: '.3px' }}>
                  POTVRDI NOVU LOZINKU
                </label>
                <input
                  type="password"
                  autoComplete="new-password"
                  placeholder="Ponovite novu lozinku"
                  value={potvrdaLozinke}
                  onChange={(e) => {
                    setPotvrdaLozinke(e.target.value)
                    setGreska('')
                  }}
                  onKeyDown={(e) => e.key === 'Enter' && void sacuvajNovuLozinku()}
                />
              </div>

              {greska && (
                <div role="alert" style={{ background: 'rgba(220,50,50,.1)', border: '0.5px solid rgba(220,50,50,.3)', borderRadius: '10px', padding: '12px 16px', fontSize: '13px', color: '#ff6b6b' }}>
                  {greska}
                </div>
              )}

              {uspjeh && (
                <div style={{ background: 'rgba(50,200,100,.1)', border: '0.5px solid rgba(50,200,100,.3)', borderRadius: '10px', padding: '12px 16px', fontSize: '13px', color: '#4caf81', lineHeight: 1.5 }}>
                  {uspjeh}
                </div>
              )}

              <button className="reset-btn" disabled={loading} onClick={() => void sacuvajNovuLozinku()}>
                {loading ? 'Čuvanje…' : 'Sačuvaj novu lozinku →'}
              </button>
            </div>
          )}

          <div style={{ marginTop: '24px', textAlign: 'center', fontSize: '13px', color: 'rgba(245,240,232,.45)' }}>
            Sjetili ste se lozinke?{' '}
            <Link href="/login" style={{ color: '#d4af37', textDecoration: 'none' }}>
              Prijavite se
            </Link>
          </div>
        </div>
      </div>
    </main>
  )
}
