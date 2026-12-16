'use client'
import { Suspense, useEffect, useState } from 'react'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { authPasswordViaApi } from '@/lib/auth-via-api'
import { isSupabaseConfigured, supabase } from '@/lib/supabase'
import type { Database } from '@/lib/supabase'
import { formatAuthError } from '@/lib/format-auth-error'
import { buildSalonSlug, fallbackSalonSlug } from '@/lib/slug'
import { isReservedSlug } from '@/lib/slug-validation'
import { buildSalonPublicUrl, CANONICAL_SITE_URL, getPublicSiteBase } from '@/lib/public-site-url'
import {
  detectCategoriesFromRegistrationInput,
  getCategoryMeta,
  inferSalonKategorija,
  SALON_CATEGORIES,
  type SalonKategorija,
} from '@/lib/salon-categories'
import { waitForClientSession } from '@/lib/wait-client-session'
import { GoogleAuthButton } from '@/components/google-auth-button'
import { BrandLogo } from '@/components/brand-logo'

const tipovi = [
  'Frizerski salon',
  'Kozmetički salon',
  'Salon za nokte',
  'Barbershop',
  'Grumer',
  'Veterinar',
  'Spa / Wellness',
  'Drugo',
]

type SalonRegistrationForm = {
  naziv: string
  email: string
  lozinka: string
  telefon: string
  grad: string
  tipovi: string[]
  kategorija: SalonKategorija | ''
  referalKod: string
  prihvatioUslove: boolean
}
type SalonRegistrationField = {
  label: string
  name: keyof Pick<SalonRegistrationForm, 'naziv' | 'email' | 'lozinka'>
  type: string
  placeholder: string
}

function formatTipZaBazu(tipoviLista: string[]): string {
  return [...new Set(tipoviLista)].sort().join(', ')
}

function RegistracijaForm() {
  const searchParams = useSearchParams()
  const refInit = (searchParams.get('ref') ?? '').trim().slice(0, 32)
  const googleParam = searchParams.get('google') === '1'
  const [korak, setKorak] = useState(1)
  const [loading, setLoading] = useState(false)
  const [greska, setGreska] = useState('')
  const [kreiraniSlug, setKreiraniSlug] = useState('')
  const [kreiranaKategorija, setKreiranaKategorija] = useState<SalonKategorija>('frizeri')
  const [googleSession, setGoogleSession] = useState<{ userId: string; email: string } | null>(null)
  const [forma, setForma] = useState<SalonRegistrationForm>({
    naziv: '',
    email: '',
    lozinka: '',
    telefon: '',
    grad: '',
    tipovi: [],
    kategorija: '',
    referalKod: refInit,
    prihvatioUslove: false,
  })

  const [alreadyHasSalonEmail, setAlreadyHasSalonEmail] = useState('')

  useEffect(() => {
    let cancelled = false

    const hydrateActiveSession = async () => {
      const session = googleParam ? await waitForClientSession(10, 80) : (await supabase.auth.getSession()).data.session
      if (cancelled || !session?.user) return

      const { data: existingSalon } = await supabase
        .from('saloni')
        .select('id')
        .eq('id', session.user.id)
        .maybeSingle()

      if (cancelled) return
      if (existingSalon) {
        if (googleParam) {
          window.location.href = '/dashboard'
          return
        }
        setAlreadyHasSalonEmail((session.user.email || '').trim())
        return
      }

      const activeEmail = (session.user.email || '').trim()
      setGoogleSession({ userId: session.user.id, email: activeEmail })
      setForma((prev) => ({
        ...prev,
        email: prev.email || activeEmail,
      }))
    }

    void hydrateActiveSession()
    return () => {
      cancelled = true
    }
  }, [googleParam])

  const handleUseAnotherAccount = async () => {
    await supabase.auth.signOut({ scope: 'local' })
    setGoogleSession(null)
    setAlreadyHasSalonEmail('')
    setForma((prev) => ({ ...prev, email: '', lozinka: '' }))
  }

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.type === 'checkbox' ? e.target.checked : e.target.value
    setForma((prev) => ({ ...prev, [e.target.name]: val }))
    setGreska('')
  }

  const toggleTip = (t: string) => {
    setGreska('')
    setForma((prev) => {
      const nextTipovi = prev.tipovi.includes(t)
        ? prev.tipovi.filter((x) => x !== t)
        : [...prev.tipovi, t]
      const { matched } = detectCategoriesFromRegistrationInput(nextTipovi)
      let nextKategorija: SalonKategorija | '' = prev.kategorija
      if (matched.length === 1) {
        nextKategorija = matched[0]
      } else if (matched.length > 1) {
        nextKategorija = prev.kategorija && matched.includes(prev.kategorija) ? prev.kategorija : matched[0]
      } else if (nextTipovi.length === 0) {
        nextKategorija = ''
      }
      return {
        ...prev,
        tipovi: nextTipovi,
        kategorija: nextKategorija,
      }
    })
  }

  const { matched: detectedCategories, hasOther: hasDrugoSelected } =
    detectCategoriesFromRegistrationInput(forma.tipovi)
  const needsCategoryChoice =
    forma.tipovi.length > 0 && (detectedCategories.length > 1 || (detectedCategories.length === 0 && hasDrugoSelected))
  const resolvedKategorijaForUi: SalonKategorija | null =
    forma.kategorija || (detectedCategories.length === 1 ? detectedCategories[0] : null)

  const handleSubmit = async () => {
    setLoading(true)
    setGreska('')
    const tipBaza = formatTipZaBazu(forma.tipovi)
    const referalBody = forma.referalKod.trim().slice(0, 32)
    const finalKategorija =
      forma.kategorija || inferSalonKategorija({ tip: tipBaza, naziv: forma.naziv })
    try {
      if (googleSession) {
        const session = await waitForClientSession()
        if (!session?.user) {
          setGreska('Google sesija je istekla. Pokušaj ponovo da se prijaviš putem Google-a.')
          setLoading(false)
          return
        }
        const email = (session.user.email || googleSession.email).trim()
        const res2 = await fetch('/api/salon/register-initial', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${session.access_token}`,
          },
          body: JSON.stringify({
            userId: session.user.id,
            naziv: forma.naziv.trim(),
            email,
            telefon: forma.telefon.trim(),
            grad: forma.grad.trim(),
            tip: tipBaza,
            kategorija: finalKategorija,
            referalKod: referalBody || undefined,
            prihvatioUslove: forma.prihvatioUslove,
          }),
        })
        const j2 = (await res2.json().catch(() => ({}))) as { error?: string }
        if (res2.ok) {
          window.location.href = '/dashboard'
          return
        }
        if (res2.status !== 503) {
          setGreska(formatAuthError(j2.error || 'Kreiranje salona nije uspjelo.', 'salon-register'))
          setLoading(false)
          return
        }
        // Fallback za okruženje bez SUPABASE_SERVICE_ROLE_SECRET preko aktivne sesije
        const baseSlug = fallbackSalonSlug(buildSalonSlug(forma.naziv))
        let slug = isReservedSlug(baseSlug) ? `${baseSlug}-salon` : baseSlug
        let suffix = 2
        while (true) {
          if (!isReservedSlug(slug)) {
            const { data: rpcAvailable, error: rpcErr } = await supabase.rpc('check_salon_slug_available', {
              p_slug: slug,
            })
            if (!rpcErr && typeof rpcAvailable === 'boolean') {
              if (rpcAvailable) break
            } else {
              const pubCheck = await supabase
                .from('saloni_public' as 'saloni')
                .select('id')
                .eq('slug', slug)
                .maybeSingle()
              if (!pubCheck.error) {
                if (!pubCheck.data) break
              } else {
                const { data: existingSlug } = await supabase.from('saloni').select('id').eq('slug', slug).maybeSingle()
                if (!existingSlug) break
              }
            }
          }
          slug = `${baseSlug}-${suffix}`
          suffix += 1
        }
        const insertRow = {
          id: session.user.id,
          naziv: forma.naziv.trim(),
          slug,
          landing_page: buildSalonPublicUrl(slug, CANONICAL_SITE_URL, finalKategorija),
          email,
          telefon: forma.telefon.trim(),
          grad: forma.grad.trim(),
          tip: tipBaza,
          kategorija: finalKategorija,
          aktivan: true,
          prihvatio_uslove: forma.prihvatioUslove,
          uslovi_prihvacen_at: forma.prihvatioUslove ? new Date().toISOString() : null,
          ...(referalBody ? { referal_kod_prijava: referalBody } : {}),
        } as Database['public']['Tables']['saloni']['Insert']

        let { error: salonError } = await supabase.from('saloni').insert(insertRow)
        if (salonError && /kategorija|column|schema cache/i.test(salonError.message)) {
          const { kategorija: _k, ...legacyRow } = insertRow
          void _k
          const retry = await supabase.from('saloni').insert(legacyRow)
          salonError = retry.error
        }
        if (salonError) {
          setGreska(formatAuthError(salonError.message, 'salon-register'))
          setLoading(false)
          return
        }
        window.location.href = '/dashboard'
        return
      }

      const email = forma.email.trim()
      const r = await authPasswordViaApi('signup', email, forma.lozinka, { app_role: 'salon_owner' })
      if (r.error) {
        setGreska(formatAuthError(r.error, 'salon-register'))
        setLoading(false)
        return
      }
      if (!r.userId) {
        setGreska('Registracija nije vratila korisnika. Pokušaj ponovo.')
        setLoading(false)
        return
      }

      if (!r.serverReturnedSession) {
        const res2 = await fetch('/api/salon/register-initial', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            userId: r.userId,
            naziv: forma.naziv,
            email,
            telefon: forma.telefon,
            grad: forma.grad,
            tip: tipBaza,
            kategorija: finalKategorija,
            referalKod: referalBody || undefined,
            prihvatioUslove: forma.prihvatioUslove,
            signup_proof: r.signup_proof || undefined,
          }),
        })
        const j2 = (await res2.json()) as { error?: string; slug?: string; kategorija?: SalonKategorija }
        if (!res2.ok) {
          setGreska(
            formatAuthError(
              j2.error ||
                'Kreiranje salona nije uspjelo. Isključi obaveznu potvrdu emaila u Supabase-u (Authentication) ili dodaj SUPABASE_SERVICE_ROLE_KEY na Vercel.',
              'salon-register',
            ),
          )
          setLoading(false)
          return
        }
        if (j2.slug) setKreiraniSlug(j2.slug)
        setKreiranaKategorija(j2.kategorija || finalKategorija)
        setKorak(3)
        setLoading(false)
        return
      }

      let sessionReady = false
      for (let i = 0; i < 8; i++) {
        const { data: s } = await supabase.auth.getSession()
        if (s.session) {
          sessionReady = true
          break
        }
        await new Promise((resolve) => setTimeout(resolve, 80))
      }
      if (!sessionReady) {
        setGreska(
          'Sesija nije sačuvana u pregledaču (kolačići / privatni režim). Dozvoli skladište podataka za ovaj sajt ili probaj drugi pregledač.',
        )
        setLoading(false)
        return
      }

      const baseSlug = fallbackSalonSlug(buildSalonSlug(forma.naziv))
      let slug = isReservedSlug(baseSlug) ? `${baseSlug}-salon` : baseSlug
      let suffix = 2

      while (true) {
        if (!isReservedSlug(slug)) {
          const { data: rpcAvailable, error: rpcErr } = await supabase.rpc('check_salon_slug_available', {
            p_slug: slug,
          })

          if (!rpcErr && typeof rpcAvailable === 'boolean') {
            if (rpcAvailable) break
          } else {
            const pubCheck = await supabase
              .from('saloni_public' as 'saloni')
              .select('id')
              .eq('slug', slug)
              .maybeSingle()

            if (!pubCheck.error) {
              if (!pubCheck.data) break
            } else {
              const { data: existingSlug, error: slugCheckError } = await supabase
                .from('saloni')
                .select('id')
                .eq('slug', slug)
                .maybeSingle()

              if (slugCheckError) {
                setGreska(formatAuthError(slugCheckError.message, 'salon-register'))
                setLoading(false)
                return
              }
              if (!existingSlug) break
            }
          }
        }

        slug = `${baseSlug}-${suffix}`
        suffix += 1
      }

      const insertRow = {
        id: r.userId,
        naziv: forma.naziv,
        slug: slug,
        landing_page: buildSalonPublicUrl(slug, CANONICAL_SITE_URL, finalKategorija),
        email,
        telefon: forma.telefon,
        grad: forma.grad,
        tip: tipBaza,
        kategorija: finalKategorija,
        aktivan: true,
        prihvatio_uslove: forma.prihvatioUslove,
        uslovi_prihvacen_at: forma.prihvatioUslove ? new Date().toISOString() : null,
        ...(referalBody ? { referal_kod_prijava: referalBody } : {}),
      } as Database['public']['Tables']['saloni']['Insert']

      let { error: salonError } = await supabase.from('saloni').insert(insertRow)
      if (salonError && /kategorija|column|schema cache/i.test(salonError.message)) {
        const { kategorija: _k, ...legacyRow } = insertRow
        void _k
        const retry = await supabase.from('saloni').insert(legacyRow)
        salonError = retry.error
      }
      if (salonError) {
        let msg = formatAuthError(salonError.message, 'salon-register')
        if (/row-level security|rls|permission denied|policy|42501/i.test(salonError.message)) {
          msg =
            'Baza je odbila kreiranje salona (prava pristupa). U Supabase Authentication isključi "Confirm email" za test ili prilagodi RLS za tabelu saloni.'
        }
        setGreska(msg)
        setLoading(false)
        return
      }

      setKreiraniSlug(slug)
      setKreiranaKategorija(finalKategorija)
      setKorak(3)
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Nepoznata greška'
      setGreska(formatAuthError(msg, 'salon-register'))
    }
    setLoading(false)
  }

  return (
    <main style={{ background: '#0a0a0a', minHeight: '100vh', color: '#f5f0e8', fontFamily: 'sans-serif', display: 'flex', flexDirection: 'column' }}>
      <style>{`
        @keyframes shimmer{0%{background-position:-200% center}100%{background-position:200% center}}
        @keyframes fadeUp{from{opacity:0;transform:translateY(20px)}to{opacity:1;transform:translateY(0)}}
        @keyframes spin{to{transform:rotate(360deg)}}
        @keyframes pulse{0%,100%{box-shadow:0 0 0 0 rgba(212,175,55,.4)}50%{box-shadow:0 0 0 8px rgba(212,175,55,0)}}
        *{box-sizing:border-box;margin:0;padding:0}
        input{outline:none;width:100%;font-size:15px;background:#1a1a1a;border:0.5px solid rgba(212,175,55,.2);color:#f5f0e8;padding:14px 16px;border-radius:12px;transition:border-color .3s;font-family:sans-serif}
        input::placeholder{color:rgba(245,240,232,.3)}
        input:focus{border-color:rgba(212,175,55,.6)}
        .tip-btn{cursor:pointer;padding:12px 16px;border-radius:12px;border:0.5px solid rgba(212,175,55,.2);background:#1a1a1a;color:rgba(245,240,232,.6);font-size:13px;transition:all .3s;text-align:center}
        .tip-btn:hover{border-color:rgba(212,175,55,.5);color:#f5f0e8}
        .tip-active{border-color:#d4af37!important;background:rgba(212,175,55,.1)!important;color:#d4af37!important}
        .submit-btn{width:100%;padding:16px;border-radius:16px;background:linear-gradient(135deg,#d4af37,#b8960c);color:#0a0a0a;font-size:16px;font-weight:600;cursor:pointer;border:none;font-family:sans-serif;transition:opacity .3s}
        .submit-btn:disabled{opacity:.6;cursor:not-allowed}
        .back-btn{background:none;border:0.5px solid rgba(245,240,232,.15);color:rgba(245,240,232,.5);padding:14px;border-radius:16px;cursor:pointer;font-size:14px;font-family:sans-serif;width:100%}
        @media(max-width:768px){
          .auth-nav{padding:14px 16px!important;gap:10px;flex-wrap:wrap}
          .auth-nav-link{font-size:12px!important}
          .auth-wrap{padding:20px 14px!important}
          .reg-card{padding:24px 18px!important;margin:0!important;border-radius:18px!important}
          .reg-card h1{font-size:22px!important}
          input,select,textarea{font-size:16px!important}
        }
        @media(max-width:400px){
          .auth-tip-grid,.auth-phone-grid{grid-template-columns:1fr!important}
        }
      `}</style>

      <nav className="auth-nav" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '18px 48px', borderBottom: '0.5px solid rgba(212,175,55,.2)', background: 'rgba(10,10,10,.97)', position: 'sticky', top: 0, zIndex: 100 }}>
        <Link href="/" style={{ textDecoration: 'none' }}><BrandLogo variant="nav" /></Link>
        <Link href="/login" className="auth-nav-link" style={{ fontSize: '14px', color: 'rgba(245,240,232,.5)', textDecoration: 'none', whiteSpace: 'nowrap' }}>Već imam nalog <span style={{ color: '#d4af37' }}>→</span></Link>
      </nav>

      <div className="auth-wrap" style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '40px 20px' }}>
        <div className="reg-card" style={{ width: '100%', maxWidth: '480px', background: '#111', border: '0.5px solid rgba(212,175,55,.2)', borderRadius: '24px', padding: '40px', animation: 'fadeUp .6s ease' }}>

          {korak < 3 && (
            <div style={{ marginBottom: '32px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                {[1, 2].map(k => (
                  <div key={k} style={{ display: 'flex', alignItems: 'center', gap: '8px', flex: 1 }}>
                    <div style={{ width: '28px', height: '28px', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '12px', fontWeight: 600, flexShrink: 0, background: korak >= k ? 'linear-gradient(135deg,#d4af37,#b8960c)' : 'rgba(212,175,55,.1)', color: korak >= k ? '#0a0a0a' : 'rgba(212,175,55,.4)', transition: 'all .3s' }}>
                      {korak > k ? '✓' : k}
                    </div>
                    <span style={{ fontSize: '12px', color: korak >= k ? 'rgba(245,240,232,.6)' : 'rgba(245,240,232,.25)' }}>{k === 1 ? 'Tip salona' : 'Detalji'}</span>
                    {k < 2 && <div style={{ flex: 1, height: '1px', background: korak > k ? 'rgba(212,175,55,.4)' : 'rgba(255,255,255,.08)' }} />}
                  </div>
                ))}
              </div>
            </div>
          )}

          {korak === 1 && (
            <div style={{ animation: 'fadeUp .4s ease' }}>
              <div style={{ marginBottom: '28px' }}>
                <div style={{ fontSize: '12px', color: '#d4af37', letterSpacing: '.5px', marginBottom: '8px' }}>KORAK 1 OD 2</div>
                <h1 style={{ fontSize: '26px', fontWeight: 500, color: '#f5f0e8', marginBottom: '8px' }}>Koje usluge pružaš?</h1>
                <p style={{ fontSize: '14px', color: 'rgba(245,240,232,.4)', lineHeight: 1.6 }}>Možeš izabrati više opcija (npr. frizerski salon, kozmetički salon, grumer, veterinar).</p>
              </div>
              {alreadyHasSalonEmail && !googleSession && (
                <div style={{ background: 'rgba(212,175,55,.08)', border: '0.5px solid rgba(212,175,55,.28)', borderRadius: '12px', padding: '12px 14px', marginBottom: '18px', fontSize: '13px', color: 'rgba(245,240,232,.85)', lineHeight: 1.5 }}>
                  Već imaš kreiran salon sa nalogom <span style={{ color: '#d4af37', fontWeight: 600 }}>{alreadyHasSalonEmail}</span>.{' '}
                  <Link href="/dashboard" style={{ color: '#d4af37', textDecoration: 'underline' }}>Otvori dashboard</Link>{' '}
                  ili{' '}
                  <button type="button" onClick={() => void handleUseAnotherAccount()} style={{ background: 'none', border: 'none', color: '#d4af37', textDecoration: 'underline', cursor: 'pointer', fontSize: '13px', padding: 0 }}>
                    registruj drugi nalog
                  </button>.
                </div>
              )}
              {googleSession && (
                <div style={{ background: 'rgba(212,175,55,.08)', border: '0.5px solid rgba(212,175,55,.28)', borderRadius: '12px', padding: '12px 14px', marginBottom: '18px', fontSize: '13px', color: 'rgba(245,240,232,.85)', lineHeight: 1.5 }}>
                  ✓ Povezan nalog: <span style={{ color: '#d4af37', fontWeight: 600 }}>{googleSession.email}</span>. Izaberi djelatnosti i nastavi na detalje salona.{' '}
                  <button type="button" onClick={() => void handleUseAnotherAccount()} style={{ background: 'none', border: 'none', color: 'rgba(245,240,232,.65)', textDecoration: 'underline', cursor: 'pointer', fontSize: '12px', padding: 0 }}>
                    Koristi drugi email
                  </button>
                </div>
              )}
              <div role="group" aria-label="Tipovi salona" className="auth-tip-grid" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', marginBottom: '20px' }}>
                {tipovi.map(t => (
                  <button
                    type="button"
                    key={t}
                    aria-pressed={forma.tipovi.includes(t)}
                    className={`tip-btn${forma.tipovi.includes(t) ? ' tip-active' : ''}`}
                    onClick={() => toggleTip(t)}
                  >
                    {t}
                  </button>
                ))}
              </div>

              {needsCategoryChoice && (
                <div style={{ marginBottom: '22px', padding: '14px', borderRadius: '14px', background: 'rgba(212,175,55,.06)', border: '0.5px solid rgba(212,175,55,.25)' }}>
                  <div style={{ fontSize: '12px', color: '#d4af37', fontWeight: 600, marginBottom: '6px' }}>
                    GLAVNA SEO KATEGORIJA IZLOGA
                  </div>
                  <p style={{ fontSize: '12px', color: 'rgba(245,240,232,.55)', lineHeight: 1.5, marginBottom: '10px' }}>
                    Odaberi kategoriju pod kojom će tvoj salon biti svrstan na pretrazi i u javnoj URL adresi:
                  </p>
                  <div role="group" aria-label="SEO kategorija" className="auth-tip-grid" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                    {SALON_CATEGORIES.map((cat) => (
                      <button
                        type="button"
                        key={cat.id}
                        aria-pressed={forma.kategorija === cat.id}
                        className={`tip-btn${forma.kategorija === cat.id ? ' tip-active' : ''}`}
                        onClick={() => setForma((prev) => ({ ...prev, kategorija: cat.id }))}
                      >
                        {cat.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {resolvedKategorijaForUi && !needsCategoryChoice && (
                <div style={{ marginBottom: '20px', padding: '10px 14px', borderRadius: '12px', background: 'rgba(212,175,55,.06)', border: '0.5px solid rgba(212,175,55,.2)', fontSize: '12px', color: 'rgba(245,240,232,.65)', lineHeight: 1.5 }}>
                  SEO kategorija: <strong style={{ color: '#d4af37' }}>{getCategoryMeta(resolvedKategorijaForUi).label}</strong>{' '}
                  <span style={{ color: 'rgba(245,240,232,.4)' }}>({`/${resolvedKategorijaForUi}/vas-salon`})</span>
                </div>
              )}

              <button
                className="submit-btn"
                disabled={forma.tipovi.length === 0 || !resolvedKategorijaForUi}
                onClick={() => setKorak(2)}
              >
                Nastavi →
              </button>

              {!googleSession && (
                <>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '12px', margin: '18px 0' }}>
                    <div style={{ flex: 1, height: '0.5px', background: 'rgba(255,255,255,.1)' }} />
                    <span style={{ fontSize: '12px', color: 'rgba(245,240,232,.35)' }}>ili</span>
                    <div style={{ flex: 1, height: '0.5px', background: 'rgba(255,255,255,.1)' }} />
                  </div>
                  <GoogleAuthButton
                    intent="salon"
                    referalKod={forma.referalKod}
                    label="Registruj salon sa Google-om"
                    onError={(msg) => setGreska(msg)}
                  />
                </>
              )}

              {greska && (
                <div role="alert" style={{ background: 'rgba(220,50,50,.1)', border: '0.5px solid rgba(220,50,50,.3)', borderRadius: '10px', padding: '12px 16px', marginTop: '14px', fontSize: '13px', color: '#ff6b6b' }}>
                  <span aria-hidden="true">⚠️ </span>{greska}
                </div>
              )}
            </div>
          )}

          {korak === 2 && (
            <div style={{ animation: 'fadeUp .4s ease' }}>
              <div style={{ marginBottom: '28px' }}>
                <div style={{ fontSize: '12px', color: '#d4af37', letterSpacing: '.5px', marginBottom: '8px' }}>KORAK 2 OD 2</div>
                <h1 style={{ fontSize: '26px', fontWeight: 500, color: '#f5f0e8', marginBottom: '8px' }}>
                  {googleSession ? 'Završi kreiranje salona' : 'Kreiraj tvoj salon'}
                </h1>
                <p style={{ fontSize: '14px', color: 'rgba(245,240,232,.4)', lineHeight: 1.6 }}>
                  {googleSession
                    ? 'Google nalog je povezan. Unesi samo naziv salona i osnovne detalje.'
                    : 'Ovi podaci će biti prikazani na tvojoj landing page.'}
                </p>
              </div>
              {!isSupabaseConfigured() && (
                <div style={{ background: 'rgba(212,175,55,.08)', border: '0.5px solid rgba(212,175,55,.35)', borderRadius: '12px', padding: '14px 16px', marginBottom: '20px', fontSize: '13px', color: 'rgba(245,240,232,.85)', lineHeight: 1.6 }}>
                  Aplikacija na ovom okruženju nema Supabase adresu u buildu. U Vercel dodaj <code style={{ color: '#d4af37' }}>NEXT_PUBLIC_SUPABASE_URL</code> i <code style={{ color: '#d4af37' }}>NEXT_PUBLIC_SUPABASE_ANON_KEY</code>, pa ponovo deploy.
                </div>
              )}

              {googleSession && (
                <div style={{ background: 'rgba(212,175,55,.08)', border: '0.5px solid rgba(212,175,55,.28)', borderRadius: '12px', padding: '12px 14px', marginBottom: '18px', fontSize: '13px', color: 'rgba(245,240,232,.82)' }}>
                  Povezan Google nalog: <span style={{ color: '#d4af37', fontWeight: 500 }}>{googleSession.email}</span>
                </div>
              )}

              <div style={{ display: 'flex', flexDirection: 'column', gap: '14px', marginBottom: '20px' }}>
                {(googleSession
                  ? ([
                      { label: 'NAZIV SALONA', name: 'naziv', type: 'text', placeholder: 'npr. Salon Elegance' },
                    ] satisfies SalonRegistrationField[])
                  : ([
                      { label: 'NAZIV SALONA', name: 'naziv', type: 'text', placeholder: 'npr. Salon Elegance' },
                      { label: 'EMAIL ADRESA', name: 'email', type: 'email', placeholder: 'salon@email.com' },
                      { label: 'LOZINKA', name: 'lozinka', type: 'password', placeholder: 'Min. 8 znakova (slovo i broj)' },
                    ] satisfies SalonRegistrationField[])
                ).map(f => (
                  <div key={f.name}>
                    <label style={{ fontSize: '12px', color: 'rgba(245,240,232,.4)', display: 'block', marginBottom: '6px', letterSpacing: '.3px' }}>{f.label}</label>
                    <input name={f.name} type={f.type} placeholder={f.placeholder} value={forma[f.name]} onChange={handleChange} />
                  </div>
                ))}
                <div>
                  <label style={{ fontSize: '12px', color: 'rgba(245,240,232,.4)', display: 'block', marginBottom: '6px', letterSpacing: '.3px' }}>REFERAL KOD (opciono)</label>
                  <input
                    name="referalKod"
                    placeholder="Ako te je kolega pozvao"
                    value={forma.referalKod}
                    onChange={handleChange}
                    autoCapitalize="characters"
                  />
                  <p style={{ fontSize: '11px', color: 'rgba(245,240,232,.32)', marginTop: '6px', lineHeight: 1.5 }}>
                    Ako si došao preko linka sa kodom, polje je već popunjeno. Poslije tri nova salona koja se registruju preko tvog koda, godišnja pretplata je {Math.round(299 * 0.85)} € umjesto 299 €.
                  </p>
                </div>
                <div className="auth-phone-grid" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                  <div>
                    <label style={{ fontSize: '12px', color: 'rgba(245,240,232,.4)', display: 'block', marginBottom: '6px', letterSpacing: '.3px' }}>TELEFON</label>
                    <input name="telefon" placeholder="+381 60 000 000" value={forma.telefon} onChange={handleChange} />
                  </div>
                  <div>
                    <label style={{ fontSize: '12px', color: 'rgba(245,240,232,.4)', display: 'block', marginBottom: '6px', letterSpacing: '.3px' }}>GRAD</label>
                    <input name="grad" placeholder="Beograd" value={forma.grad} onChange={handleChange} />
                  </div>
                </div>
                <div>
                  <label style={{ fontSize: '12px', color: 'rgba(245,240,232,.4)', display: 'flex', alignItems: 'flex-start', gap: '8px', cursor: 'pointer', lineHeight: 1.5, marginTop: '4px' }}>
                    <input
                      type="checkbox"
                      name="prihvatioUslove"
                      checked={forma.prihvatioUslove}
                      onChange={handleChange}
                      required
                      style={{ accentColor: '#d4af37', width: '18px', height: '18px', flexShrink: 0, marginTop: '2px' }}
                    />
                    <span>
                      Prihvatam <Link href="/terms" target="_blank" rel="noopener noreferrer" style={{ color: '#d4af37', textDecoration: 'underline' }}>Uslove korištenja</Link> i <Link href="/privacy" target="_blank" rel="noopener noreferrer" style={{ color: '#d4af37', textDecoration: 'underline' }}>Pravila privatnosti</Link> *
                    </span>
                  </label>
                </div>
              </div>

              {greska && (
                <div role="alert" style={{ background: 'rgba(220,50,50,.1)', border: '0.5px solid rgba(220,50,50,.3)', borderRadius: '10px', padding: '12px 16px', marginBottom: '16px', fontSize: '13px', color: '#ff6b6b' }}>
                  <span aria-hidden="true">⚠️ </span>{greska}
                </div>
              )}

              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                <button
                  className="submit-btn"
                  disabled={!forma.naziv.trim() || (!googleSession && (!forma.email || !forma.lozinka)) || !forma.prihvatioUslove || loading}
                  onClick={handleSubmit}
                >
                  {loading
                    ? <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '10px' }}>
                      <span style={{ width: '16px', height: '16px', border: '2px solid rgba(10,10,10,.3)', borderTop: '2px solid #0a0a0a', borderRadius: '50%', display: 'inline-block', animation: 'spin 0.8s linear infinite' }} />
                      Kreiramo tvoj salon...
                    </span>
                    : googleSession ? 'Završi i otvori dashboard →' : 'Kreiraj salon besplatno →'}
                </button>
                <button className="back-btn" onClick={() => setKorak(1)}>← Nazad</button>
              </div>
            </div>
          )}

          {korak === 3 && (
            <div style={{ animation: 'fadeUp .4s ease', textAlign: 'center' }}>
              <div style={{ width: '72px', height: '72px', background: 'linear-gradient(135deg,#d4af37,#b8960c)', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '32px', margin: '0 auto 24px' }}>✓</div>
              <h1 style={{ fontSize: '26px', fontWeight: 500, color: '#f5f0e8', marginBottom: '12px' }}>Salon je kreiran!</h1>
              <p style={{ fontSize: '14px', color: 'rgba(245,240,232,.45)', lineHeight: 1.7, marginBottom: '8px' }}>
                Dobrodošao, <span style={{ color: '#d4af37', fontWeight: 500 }}>{forma.naziv}</span>!
              </p>
              <p style={{ fontSize: '14px', color: 'rgba(245,240,232,.45)', lineHeight: 1.7, marginBottom: '32px' }}>
                Provjeri email i potvrdi registraciju, zatim se prijavi.
              </p>
              <div style={{ background: 'rgba(212,175,55,.08)', border: '0.5px solid rgba(212,175,55,.2)', borderRadius: '12px', padding: '16px', marginBottom: '28px' }}>
                <div style={{ fontSize: '12px', color: 'rgba(245,240,232,.4)', marginBottom: '6px' }}>TVOJ JAVNI LINK</div>
                <div style={{ fontSize: '15px', color: '#d4af37', fontWeight: 500, wordBreak: 'break-all' }}>
                  {buildSalonPublicUrl(kreiraniSlug || fallbackSalonSlug(buildSalonSlug(forma.naziv)), getPublicSiteBase(), kreiranaKategorija)}
                </div>
                <div style={{ fontSize: '11px', color: 'rgba(245,240,232,.45)', marginTop: '6px' }}>
                  Kategorija: {getCategoryMeta(kreiranaKategorija).label}
                </div>
              </div>
              <Link href="/login" style={{ display: 'block', width: '100%', padding: '16px', borderRadius: '16px', background: 'linear-gradient(135deg,#d4af37,#b8960c)', color: '#0a0a0a', fontSize: '16px', fontWeight: 600, textDecoration: 'none', textAlign: 'center' }}>
                Prijavi se →
              </Link>
            </div>
          )}
        </div>
      </div>

      <footer style={{ textAlign: 'center', padding: '20px', borderTop: '0.5px solid rgba(212,175,55,.1)', color: 'rgba(245,240,232,.25)', fontSize: '12px' }}>
        © {new Date().getFullYear()} Tvoj Izlog
      </footer>
    </main>
  )
}

export default function Registracija() {
  return (
    <Suspense
      fallback={(
        <main style={{ background: '#0a0a0a', minHeight: '100vh', color: 'rgba(245,240,232,.45)', fontFamily: 'sans-serif', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          Učitavanje…
        </main>
      )}
    >
      <RegistracijaForm />
    </Suspense>
  )
}
