import { Metadata } from 'next'
import Link from 'next/link'
import React from 'react'
import { BrandLogo } from '@/components/brand-logo'
import { CookieSettingsTrigger } from '@/components/cookie-settings-trigger'

export const metadata: Metadata = {
  title: 'Uslovi korištenja | Tvoj Izlog',
  description: 'Uslovi korištenja aplikacije Tvoj Izlog za upravljanje frizerskim i kozmetičkim salonima.',
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section style={{ marginBottom: '26px' }}>
      <h2
        style={{
          fontSize: '18px',
          fontWeight: 600,
          color: '#d4af37',
          marginBottom: '10px',
          fontFamily: 'Georgia, serif',
        }}
      >
        {title}
      </h2>
      <div style={{ fontSize: '14.5px', lineHeight: 1.8, color: 'rgba(245,240,232,0.85)' }}>{children}</div>
    </section>
  )
}

export default function TermsPage() {
  const GOLD = '#d4af37'

  return (
    <main style={{ background: '#0a0a0a', minHeight: '100vh', color: '#f5f0e8', fontFamily: 'sans-serif' }}>
      <style>{`
        @keyframes shimmer{0%{background-position:-200% center}100%{background-position:200% center}}
        a:hover{color:#d4af37}
        .legal-card{overflow-wrap:anywhere}
        @media(max-width:768px){
          .legal-nav{padding:14px 16px!important;gap:10px;flex-wrap:wrap}
          .legal-nav-link{font-size:12px!important}
          .legal-wrap{padding:28px 14px 64px!important}
          .legal-card{padding:20px 16px!important;border-radius:16px!important}
        }
      `}</style>

      <nav className="legal-nav" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '18px 48px', borderBottom: '0.5px solid rgba(212,175,55,.2)', background: 'rgba(10,10,10,.97)', position: 'sticky', top: 0, zIndex: 100 }}>
        <Link href="/" style={{ textDecoration: 'none' }}><BrandLogo variant="nav" /></Link>
        <Link href="/" className="legal-nav-link" style={{ fontSize: '14px', color: 'rgba(245,240,232,.5)', textDecoration: 'none', whiteSpace: 'nowrap' }}>← Nazad na početnu</Link>
      </nav>

      <div className="legal-wrap" style={{ maxWidth: '800px', margin: '0 auto', padding: '60px 24px 100px' }}>
        <h1 style={{ fontSize: 'clamp(28px,5vw,44px)', fontWeight: 700, fontFamily: 'Georgia,serif', color: '#f5f0e8', marginBottom: '8px' }}>
          Uslovi korištenja
        </h1>
        <p style={{ color: 'rgba(245,240,232,0.4)', marginBottom: '36px', fontSize: '15px' }}>
          Zadnje ažuriranje: 25. august 2026.
        </p>

        <div className="legal-card" style={{ background: '#111', border: '0.5px solid rgba(212,175,55,.15)', borderRadius: '20px', padding: 'clamp(20px, 5vw, 48px)' }}>
          <Section title="1. Uvod i prihvaćanje uslova">
            <p>
              Dobrodošli u Tvoj Izlog (&quot;mi&quot;, &quot;naš&quot;, &quot;aplikacija&quot;). Koristeći našu aplikaciju i usluge, prihvaćate ove Uslove korištenja (&quot;Uslovi&quot;). Molimo vas da ih pažljivo pročitate.
            </p>
          </Section>

          <Section title="2. Opis usluge">
            <p>
              Tvoj Izlog je SaaS platforma za upravljanje frizerskim, kozmetičkim i drugim tipovima salona. Omogućuje: online zakazivanje termina putem javne landing stranice, upravljanje uslugama, zaposlenima, lagerom, analitiku, automatske podsjetnike, recenzije, lojalnost i crnu listu klijenata.
            </p>
          </Section>

          <Section title="3. Registracija i nalog">
            <ul style={{ paddingLeft: '20px', margin: 0 }}>
              <li>Registracijom salon postaje &quot;vlasnik naloga&quot; i odgovoran je za sve aktivnosti na svom nalogu.</li>
              <li>Vlasnik mora unijeti tačne podatke (naziv, email, telefon, grad, tip salona).</li>
              <li>Lozinke se čuvaju heširane (bcrypt) – mi ih ne vidimo niti čuvamo u čitljivom obliku.</li>
            </ul>
          </Section>

          <Section title="4. Pretplate i plaćanje">
            <ul style={{ paddingLeft: '20px', margin: 0 }}>
              <li>Dostupni planovi: Mjesečni (29,99 €/mj), Godišnji (299 €/god), Doživotna licenca (1.200 € jednokratno).</li>
              <li>Cijene su u EUR, plaćanje obavlja se putem Stripe (kartica) ili putem fakture (dogovorno).</li>
              <li>Promo kod &quot;Osnivac10&quot; daje doživotnu licencu za 500 € (limitirano na 10 licenci).</li>
              <li>Preporuka: za 3 nova salona registrovana putem referal koda, godišnja pretplata snižava se na 254 €.</li>
              <li>Otkazivanje: mjesečni plan se može otkazati u bilo kom trenutku, godišnji i doživotni nisu povratni.</li>
            </ul>
          </Section>

          <Section title="5. Odgovornost vlasnika salona">
            <ul style={{ paddingLeft: '20px', margin: 0 }}>
              <li>Vlasnik je odgovoran za sadržaj svoje landing stranice (usluge, cijene, radno vrijeme, slike).</li>
              <li>Vlasnik mora imati sve potrebne dozvole/licence za rad (sanitarna ispravnost, stručne licence itd.).</li>
              <li>Vlasnik upravlja podacima svojih klijenata u skladu sa zakonom.</li>
            </ul>
          </Section>

          <Section title="6. Podaci klijenata i privatnost">
            <p>
              Detaljna obrada osobnih podataka opisana je u{' '}
              <Link href="/privacy" style={{ color: GOLD }}>Pravilima privatnosti</Link>. Kratko: mi smo{' '}
              <strong>procesori</strong> podataka, vlasnik salona je <strong>kontroler</strong>. Mi ne prodajemo niti dijelimo podatke klijenata sa trećim stranama osim za tehničke potrebe (hosting, email, push notifikacije).
            </p>
          </Section>

          <Section title="7. Intelektualna svojina">
            <ul style={{ paddingLeft: '20px', margin: 0 }}>
              <li>Kod, dizajn, baza podataka i funkcionalnosti platforme Tvoj Izlog su naša intelektualna svojina.</li>
              <li>Vlasnik salona zadržava prava na svoje slike, logo, tekstove i podatke klijenata.</li>
              <li>Prilikom otkazivanja pretplate, vlasnik može izvesti svoje podatke (JSON/CSV).</li>
            </ul>
          </Section>

          <Section title="8. Dostupnost i održavanje">
            <ul style={{ paddingLeft: '20px', margin: 0 }}>
              <li>Ciljamo na 99,9% uptime. Planirano održavanje obavljamo noću (najčešće 02–04h).</li>
              <li>Ne garantujemo neprekidnu dostupnost (force majeure, DDoS, problemi sa dobavljačem oblaka).</li>
            </ul>
          </Section>

          <Section title="9. Odricanje od garancija i ograničenje odgovornosti">
            <p>
              Usluga se pruža &quot;kakva jest&quot; i &quot;kada je dostupna&quot;. Ne snosimo odgovornost za: gubitak profita, gubitak podataka zbog greške korisnika, radnje trećih strana (Stripe, Supabase, Vercel, Firebase), ili bilo kakve indirektne štete. Naša ukupna odgovornost ograničena je na iznos plaćen u zadnjih 12 mjeseci.
            </p>
          </Section>

          <Section title="10. Promjene Uslova">
            <p>
              Možemo izmijeniti ove Uslove. O svim važnijim promjenama obavijestićemo vas emailom najmanje 30 dana prije stupanja na snagu. Nastavak korištenja nakon promjene znači prihvaćanje novih Uslova.
            </p>
          </Section>

          <Section title="11. Primjenjivo pravo i raskid">
            <ul style={{ paddingLeft: '20px', margin: 0 }}>
              <li>Ovi Uslovi su podložni zakonima Bosne i Hercegovine / Republike Srbije / Crne Gore (prema sjedištu korisnika).</li>
              <li>Svi sporovi rješavaju se mirno, a ako to ne uspije — nadležnim sudom u sjedištu korisnika.</li>
            </ul>
          </Section>

          <Section title="12. Kontakt">
            <p>
              Za pitanja oko ovih Uslova:{' '}
              <a href="mailto:legal@tvojizlog.app" style={{ color: GOLD }}>legal@tvojizlog.app</a> ili putem{' '}
              <Link href="/#contact" style={{ color: GOLD }}>kontakt forme</Link>.
            </p>
          </Section>
        </div>

        <div style={{ marginTop: '40px', textAlign: 'center' }}>
          <Link href="/" style={{ color: GOLD, textDecoration: 'none', fontWeight: 600 }}>
            ← Vrati se na početnu stranicu
          </Link>
        </div>
      </div>

      <footer style={{ borderTop: '0.5px solid rgba(212,175,55,.1)', padding: '24px', textAlign: 'center', color: 'rgba(245,240,232,.25)', fontSize: '12px', display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '14px', flexWrap: 'wrap' }}>
        <span>© {new Date().getFullYear()} Tvoj Izlog. Sva prava zadržana.</span>
        <CookieSettingsTrigger
          style={{
            background: 'transparent',
            border: 'none',
            padding: 0,
            color: 'rgba(245,240,232,0.55)',
            fontSize: '12px',
            cursor: 'pointer',
            textDecoration: 'underline',
          }}
        />
      </footer>
    </main>
  )
}