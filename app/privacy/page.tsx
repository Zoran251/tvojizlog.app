import { Metadata } from 'next'
import Link from 'next/link'
import React from 'react'
import { BrandLogo } from '@/components/brand-logo'
import { CookieSettingsTrigger, PrivacyConsentControl } from '@/components/cookie-settings-trigger'

export const metadata: Metadata = {
  title: 'Pravila privatnosti | Tvoj Izlog',
  description:
    'Pravila privatnosti i zaštite podataka platforme Tvoj Izlog za Srbiju, Bosnu i Hercegovinu i EU (GDPR).',
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section style={{ marginBottom: '28px' }}>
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
      <div style={{ fontSize: '14.5px', lineHeight: 1.75, color: 'rgba(245,240,232,0.85)' }}>{children}</div>
    </section>
  )
}

function SubTitle({ children }: { children: React.ReactNode }) {
  return (
    <h3
      style={{
        fontSize: '15px',
        fontWeight: 600,
        color: '#f5f0e8',
        marginTop: '14px',
        marginBottom: '8px',
      }}
    >
      {children}
    </h3>
  )
}

function BulletList({ items }: { items: React.ReactNode[] }) {
  return (
    <ul style={{ paddingLeft: '20px', margin: '8px 0 12px', display: 'flex', flexDirection: 'column', gap: '6px' }}>
      {items.map((item, idx) => (
        <li key={idx}>{item}</li>
      ))}
    </ul>
  )
}

export default function PrivacyPage() {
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

      <nav
        className="legal-nav"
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
        <Link href="/" className="legal-nav-link" style={{ fontSize: '14px', color: 'rgba(245,240,232,.5)', textDecoration: 'none', whiteSpace: 'nowrap' }}>
          ← Nazad na početnu
        </Link>
      </nav>

      <div className="legal-wrap" style={{ maxWidth: '820px', margin: '0 auto', padding: '60px 24px 100px' }}>
        <h1
          style={{
            fontSize: 'clamp(28px,5vw,44px)',
            fontWeight: 700,
            fontFamily: 'Georgia,serif',
            color: '#f5f0e8',
            marginBottom: '8px',
          }}
        >
          Pravila privatnosti
        </h1>
        <p style={{ color: 'rgba(245,240,232,0.45)', marginBottom: '36px', fontSize: '14px' }}>
          Verzija 5 · Posljednje ažuriranje: 20. decembar 2026.
        </p>

        <div
          className="legal-card"
          style={{
            background: '#111',
            border: '0.5px solid rgba(212,175,55,.15)',
            borderRadius: '20px',
            padding: 'clamp(20px, 5vw, 48px)',
          }}
        >
          <Section title="1. Operator platforme i teritorijalna primjena">
            <p>
              Platformu <strong>Tvoj Izlog</strong> („mi“, „platforma“) razvija i održava osnivač platforme kao fizičko
              lice za potrebe salona i njihovih klijenata prvenstveno na tržištu <strong>Republike Srbije</strong> i{' '}
              <strong>Bosne i Hercegovine</strong>, sa tehničkom i pravnom arhitekturom usklađenom sa{' '}
              <strong>Opštom uredbom o zaštiti podataka Evropske unije (GDPR — Uredba (EU) 2016/679)</strong> radi
              podrške poslovanju i širenju na tržište Evropske unije.
            </p>
            <p style={{ marginTop: '10px' }}>
              Obrada ličnih podataka vrši se u skladu sa Zakonom o zaštiti podataka o ličnosti Republike Srbije, Zakonom
              o zaštiti ličnih podataka Bosne i Hercegovine i odredbama GDPR-a. Kontakt za pitanja privatnosti:{' '}
              <a href="mailto:info@tvojizlog.app" style={{ color: GOLD }}>
                info@tvojizlog.app
              </a>
              .
            </p>
          </Section>

          <Section title="2. Obuhvat i uloge u obradi podataka">
            <p>
              Ova Pravila privatnosti odnose se na sve dijelove platforme Tvoj Izlog: početnu prezentaciju i kontakt formu,
              kontrolnu tablu za vlasnike salona (Dashboard), javne stranice salona za online zakazivanje, korisnički
              portal za kupce, kao i prateća obavještenja i administrativne alate.
            </p>
            <BulletList
              items={[
                <>
                  <strong>Podaci vlasnika salona i posjetilaca platforme</strong>: Tvoj Izlog nastupa kao{' '}
                  <strong>rukovalac (kontrolor)</strong> podataka.
                </>,
                <>
                  <strong>Podaci klijenata pojedinačnog salona</strong> (zakazani termini, bilješke, lojalnost u okviru tog
                  salona): vlasnik salona je <strong>rukovalac (kontrolor)</strong>, dok je Tvoj Izlog tehnički{' '}
                  <strong>obrađivač (procesor)</strong> podataka.
                </>,
                <>
                  <strong>Jedinstveni nalog kupca i zaštita od zloupotreba</strong>: Tvoj Izlog upravlja jedinstvenim
                  kupac-nalogom za prijavu kod više salona i mehanizmom zaštite od zloupotreba termina (crna lista).
                  Saloni imaju uvid <strong>isključivo u sopstvene blokirane klijente</strong> — podaci o blokiranim
                  kupcima ne dijele se između različitih salona.
                </>,
              ]}
            />
          </Section>

          <Section title="3. Koje podatke prikupljamo">
            <SubTitle>Od vlasnika salona i osoblja</SubTitle>
            <BulletList
              items={[
                <>
                  <strong>Podaci naloga i autentifikacije</strong>: ime/naziv, email adresa, telefon, grad, kategorija
                  salona, lozinka (isključivo u kriptografski heširanom obliku), podaci o sesiji i MFA verifikaciji.
                </>,
                <>
                  <strong>Profil i podešavanja salona</strong>: javni link (slug), adresa, radno vrijeme po danima, opcija
                  automatske potvrde termina, logo, brend boje, opis i galerija fotografija radova.
                </>,
                <>
                  <strong>Poslovna evidencija</strong>: cjenovnik i opis usluga (uključujući valutu i opcione fotografije),
                  spisak zaposlenih (ime, uloga, opciona fotografija), lager i normativi potrošnje materijala po usluzi,
                  evidencija rashoda i analitika prihoda/profita.
                </>,
                <>
                  <strong>Pretplate i preporuke (referal program)</strong>: izabrani paket, status pretplate, jedinstveni
                  referal kod i evidencija preporučenih salona.
                </>,
              ]}
            />

            <SubTitle>Od klijenata salona (kupaca)</SubTitle>
            <BulletList
              items={[
                <>
                  <strong>Profil i zakazivanje</strong>: ime i prezime, broj telefona, opciona email adresa, napomena uz
                  termin, izabrana usluga, izabrani zaposleni, datum i vrijeme termina, status termina i istorija izmjena
                  ili otkazivanja.
                </>,
                <>
                  <strong>Program lojalnosti i recenzije</strong>: broj potvrđenih posjeta i napredak ka nagradi (odvojeno
                  za svaki salon), ocjene (1–5), komentari i odgovori salona na recenzije.
                </>,
                <>
                  <strong>Zaštita termina (postepena crna lista i žalbe)</strong>: broj telefona, ime (opciono), razlog
                  unosa (nedolazak na termin, vrlo kasno otkazivanje ili ručni unos od strane salona), nivo i rok trajanja
                  blokade (1. prekršaj: 7 dana; 2. prekršaj: 1 mjesec; 3. prekršaj: trajna blokada), kao i eventualni
                  tekst žalbe upućene administratoru.
                </>,
              ]}
            />

            <SubTitle>Od posjetilaca i kontakt forme</SubTitle>
            <BulletList
              items={[
                <>
                  <strong>Kontakt poruke</strong>: ime, email adresa i tekst poruke poslat putem kontakt forme na
                  početnoj stranici.
                </>,
                <>
                  <strong>Tehnički i bezbjednosni podaci</strong>: IP adresa (isključivo za zaštitu od prekomjernih
                  zahtjeva — rate limiting), user agent, revizioni logovi bezbjednosnih događaja i pretplate za push
                  obavještenja (Web Push subscription / FCM token).
                </>,
              ]}
            />

            <SubTitle>Od učesnika pilot-ankete (/anketa)</SubTitle>
            <BulletList
              items={[
                <>
                  <strong>Anonimni odgovori na pitanja</strong>: izabrana uloga (vlasnik salona ili klijent), odgovori na
                  pitanja 1–4 i opcioni tačan iznos mjesečne cijene u KM. Anonimni odgovori <strong>ne povezuju se</strong>{' '}
                  sa korisničkim nalozima, a u tabelu odgovora <strong>ne čuvaju se IP adrese niti digitalni otisci
                  uređaja (fingerprinting)</strong>.
                </>,
                <>
                  <strong>Opcioni kontakt podaci (isključivo uz Vašu saglasnost)</strong>: ukoliko dobrovoljno zatražite
                  informacije ili pilot-testiranje, čuvaju se naziv salona (kod vlasnika), email adresa, opcioni broj
                  telefona, tip interesovanja, izvor i status kontakta, dvije odvojene saglasnosti (kontakt i opcioni
                  marketing), verzija i vrijeme davanja saglasnosti, kao i vrijeme eventualnog povlačenja saglasnosti.
                </>,
                <>
                  <strong>Bez automatizovanog profilisanja</strong>: odgovori iz ankete ne koriste se za automatizovano
                  donošenje odluka niti za automatizovano profilisanje ispitanika.
                </>,
              ]}
            />
          </Section>

          <Section title="4. Pravna osnova obrade (GDPR član 6)">
            <BulletList
              items={[
                <>
                  <strong>Izvršenje ugovora (član 6.1.b)</strong>: registracija naloga, održavanje javne stranice salona,
                  zakazivanje, izmjena i potvrda termina, vođenje evidencije usluga, osoblja, lagera i lojalnosti.
                </>,
                <>
                  <strong>Zakonska obaveza (član 6.1.c)</strong>: ispunjavanje poreskih, računovodstvenih i zakonskih
                  obaveza kada postoje komercijalne transakcije ili zvanični zahtjevi nadležnih organa.
                </>,
                <>
                  <strong>Legitimni interes (član 6.1.f)</strong>: bezbjednost platforme, sprječavanje lažnih rezervacija i
                  zloupotreba (crna lista, rate limiting, audit log), poslovna analitika za vlasnike salona i unaprjeđenje
                  stabilnosti aplikacije.
                </>,
                <>
                  <strong>Pristanak (član 6.1.a)</strong>: slanje push obavještenja u pregledaču ili na uređaju (isključivo
                  kada korisnik sam klikne i odobri dozvolu), objava recenzije ili komunikacija putem kontakt forme, kao i{' '}
                  <strong>opciono mjerenje posjećenosti putem Google Analytics 4</strong> koje se aktivira isključivo nakon
                  Vašeg izričitog pristanka u baneru ili podešavanjima kolačića.
                </>,
              ]}
            />
          </Section>

          <Section title="5. Kako koristimo podatke i funkcije aplikacije">
            <BulletList
              items={[
                <>Prikaz ponude salona, slobodnih termina u realnom vremenu i omogućavanje zakazivanja.</>,
                <>
                  Slanje potvrda, izmjena, otkazivanja i automatskih podsjetnika pred termin (oko 1 sat prije termina) putem
                  obavještenja u aplikaciji, Web Push / FCM poruka i transakcijskih emailova.
                </>,
                <>
                  Automatsko umanjenje stanja lagera pri potvrdi termina (kada je normativ podešen), obračun prihoda,
                  rashoda, profita i učinka po zaposlenima i vjernim klijentima.
                </>,
                <>
                  Obračun lojalnosti po pojedinačnom salonu uz jedinstveni nalog kupca, primjenu postepenih pravila zaštite
                  od kasnog otkazivanja ili nedolaska (7 dana → 1 mjesec → trajno), mogućnost da salon ukloni blokadu
                  svog klijenta i obradu žalbi kupaca od strane administratora na svakom nivou blokade.
                </>,
                <>Generisanje QR koda za javnu stranicu salona (lokalno u pregledaču, bez slanja podataka trećim licima).</>,
              ]}
            />
          </Section>

          <Section title="6. Treće strane (obrađivači) i buduće kartično plaćanje">
            <p>
              Podatke ne prodajemo niti iznajmljujemo. Tehničku obradu povjeravamo isključivo sljedećim pouzdanim
              partnerima i servisima u skladu sa ugovorima o obradi podataka (DPA):
            </p>
            <BulletList
              items={[
                <>
                  <strong>Supabase (PostgreSQL, Auth, RLS)</strong> — baza podataka, autentifikacija i izolacija podataka
                  po salonu/korisniku (EU regioni / standardne ugovorne klauzule).
                </>,
                <>
                  <strong>Cloud hosting infrastruktura (Vercel)</strong> — izvršavanje aplikacije, server-side API ruta
                  i zakazanih podsjetnika (cron poslovi).
                </>,
                <>
                  <strong>Resend</strong> — isporuka transakcijskih emailova i obavještenja iz kontakt forme.
                </>,
                <>
                  <strong>Web Push (VAPID) i Firebase Cloud Messaging (Google FCM)</strong> — isporuka push obavještenja u
                  pregledaču i na uređajima za korisnike koji su dali pristanak.
                </>,
                <>
                  <strong>Twilio (WhatsApp)</strong> — opciona hitna obavještenja administratoru ili salonu prilikom
                  promjena ili otkazivanja termina.
                </>,
                <>
                  <strong>Google Maps Embed</strong> — prikaz mape lokacije na javnoj stranici salona kada salon upiše
                  adresu ili grad.
                </>,
                <>
                  <strong>Google Analytics 4 (Google Ireland Limited / Google LLC)</strong> — opciona analitika posjećenosti
                  i korištenja stranica radi unaprjeđenja platforme. Aktivira se <strong>isključivo uz Vaš prethodni
                  pristanak</strong> (prije pristanka ne šalju se nikakvi zahtjevi prema Google serverima). Google Signals i
                  oglasna personalizacija su trajno isključeni, a lični podaci, tokeni i OAuth kodovi ne šalju se u događajima.
                </>,
                <>
                  <strong>Kartično plaćanje i buduća monetizacija (u pripremi)</strong>: kartično plaćanje u ovom
                  trenutku <strong>nije aktivirano</strong> jer osnivač platforme kao fizičko lice razmatra održiv i
                  zakonit model monetizacije i naplate. Kada online kartično plaćanje bude uvedeno (npr. putem
                  licenciranog PCI-DSS procesora plaćanja kao što je Stripe ili ovlašćenog lokalnog PSP partnera),
                  platne kartice će se obrađivati direktno kod procesora — <strong>Tvoj Izlog nikada neće vidjeti,
                  obrađivati niti čuvati brojeve platnih kartica, CVV kodove niti bankovne podatke</strong>.
                </>,
              ]}
            />
          </Section>

          <Section title="7. Međunarodni prenosi podataka">
            <p>
              Primarna infrastruktura baze podataka nalazi se u okviru Evropskog ekonomskog prostora (EU) ili kod
              dobavljača koji obezbjeđuju Standardne ugovorne klauzule (SCC) i adekvatne tehničke mjere zaštite u skladu
              sa GDPR-om i lokalnim propisima Srbije i BiH.
            </p>
          </Section>

          <Section title="8. Rokovi čuvanja podataka">
            <BulletList
              items={[
                <>
                  <strong>Podaci naloga salona i kupaca</strong>: čuvaju se dok je nalog aktivan ili dok korisnik odnosno
                  vlasnik salona ne zatraži brisanje.
                </>,
                <>
                  <strong>Finansijska i pretplatnička evidencija</strong>: u slučaju naplatnih transakcija čuva se u
                  skladu sa važećim poreskim i računovodstvenim propisima (do 5 godina).
                </>,
                <>
                  <strong>Revizioni i bezbjednosni logovi</strong>: do 12 mjeseci radi zaštite od zloupotreba i analize
                  incidenata.
                </>,
                <>
                  <strong>Automatske sigurnosne kopije (backup)</strong>: rotiraju se ciklično u okviru infrastrukture
                  baze podataka (do 30 dana).
                </>,
                <>
                  <strong>Podaci pilot-ankete (/anketa)</strong>: anonimni istraživački odgovori čuvaju se do 12 mjeseci
                  nakon završetka pilot-faze radi analize potreba tržišta. Opcioni kontakt podaci čuvaju se do povlačenja
                  saglasnosti, prestanka svrhe komunikacije ili podnošenja zahtjeva za brisanje (najduže 12 mjeseci od
                  posljednje aktivnosti).
                </>,
              ]}
            />
          </Section>

          <Section title="9. Vaša prava">
            <p>
              U skladu sa važećim propisima u Republici Srbiji, Bosni i Hercegovini i GDPR-om (članovi 15–22), imate pravo
              na pristup podacima, ispravku netačnih podataka, brisanje („pravo na zaborav“), ograničenje obrade,
              prenosivost podataka, ljudsku provjeru odluke i prigovor na obradu zasnovanu na legitimnom interesu, kao i
              opoziv datog pristanka za push obavještenja u bilo kom trenutku.
            </p>
            <p style={{ marginTop: '10px' }}>
              U slučaju blokade naloga (1. nivo – 7 dana, 2. nivo – 1 mjesec ili 3. nivo – trajna blokada), kupac na
              svakom nivou ima direktno pravo da u aplikaciji podnese <strong>žalbu administratoru</strong> radi ljudske
              provjere i eventualnog brisanja blokade, a i sam salon može u svakom trenutku ukloniti blokadu svog
              klijenta. Zahtjeve u vezi sa terminima možete uputiti direktno salonu ili nama na{' '}
              <a href="mailto:info@tvojizlog.app" style={{ color: GOLD }}>
                info@tvojizlog.app
              </a>
              , a mi ćemo odgovoriti u roku od najkasnije 30 dana. Takođe imate pravo podnošenja pritužbe nadležnom
              nadzornom organu (Povjereniku za informacije od javnog značaja i zaštitu podataka o ličnosti u Srbiji,
              Agenciji za zaštitu ličnih podataka u BiH ili nadležnom tijelu u EU).
            </p>
          </Section>

          <Section title="10. Bezbjednosne mjere">
            <BulletList
              items={[
                <>Šifrovani prenos svih podataka putem HTTPS / TLS protokola i bezbjednosnih HTTP zaglavlja.</>,
                <>Row Level Security (RLS) politike u bazi tako da svaki salon i kupac pristupa isključivo svojim podacima.</>,
                <>Kriptografsko heširanje lozinki i sigurno čuvanje serverskih ključeva isključivo na serveru.</>,
                <>Ograničavanje broja zahtjeva (rate limiting) i reviziono bilježenje osjetljivih izmjena.</>,
                <>Enkripcija podataka u mirovanju na nivou baze podataka (AES-256).</>,
              ]}
            />
          </Section>

          <Section title="11. Kolačići, localStorage i Service Worker">
            <BulletList
              items={[
                <>
                  <strong>Neophodni kolačići i sesija</strong>: tokeni za prijavu i sigurnosni oporavak sesije bez kojih
                  prijava i rezervacija ne mogu funkcionisati.
                </>,
                <>
                  <strong>Lokalna memorija pregledača (localStorage)</strong>: pamćenje statusa posljednjeg zahtjeva za
                  termin na javnoj stranici salona i stanja prijave radi bržeg učitavanja.
                </>,
                <>
                  <strong>Service Worker</strong>: registruje se isključivo za prijem Web Push obavještenja kada to
                  korisnik zatraži.
                </>,
                <>
                  <strong>Kolačić podešavanja saglasnosti (ti_analytics_consent)</strong>: neophodan first-party kolačić
                  koji čuva Vaš izbor („Prihvati analitiku“ ili „Samo neophodni kolačići“) kako Vam se upit ne bi stalno
                  ponavljao.
                </>,
                <>
                  <strong>Analitički kolačići (Google Analytics 4 — isključivo uz pristanak)</strong>: koristimo ih samo
                  ako kliknete „Prihvati analitiku“ za mjerenje posjeta stranica i unaprjeđenje korisničkog iskustva. Prije
                  pristanka — kao i ako izaberete „Samo neophodni kolačići“ — Google Analytics skripta se uopšte ne učitava
                  i ne šalje podatke. Oglasna personalizacija i Google Signals su isključeni, a osjetljivi URL parametri se
                  automatski uklanjaju. Svoj izbor možete promijeniti ili opozvati u bilo kom trenutku ispod ili putem linka
                  „Podešavanja kolačića“.
                </>,
              ]}
            />
            <PrivacyConsentControl />
          </Section>

          <Section title="12. Maloljetna lica">
            <p>
              Platforma nije namijenjena samostalnom korištenju od strane osoba mlađih od 16 godina. Ukoliko salon unosi
              podatke maloljetnog lica radi pružanja usluge, vlasnik salona je odgovoran za pribavljanje saglasnosti
              roditelja ili zakonskog staratelja.
            </p>
          </Section>

          <Section title="13. Izmjene pravila i kontakt">
            <p>
              Ova Pravila privatnosti mogu biti povremeno ažurirana kako bi pratila nove funkcionalnosti (uključujući
              buduće uvođenje platnog procesora) ili zakonske promjene. O značajnim izmjenama registrovane korisnike
              obavještavamo putem emaila ili obavještenja u aplikaciji, a datum posljednje verzije uvijek je istaknut na vrhu
              stranice.
            </p>
            <p style={{ marginTop: '10px' }}>
              Kontakt za privatnost:{' '}
              <a href="mailto:info@tvojizlog.app" style={{ color: GOLD }}>
                info@tvojizlog.app
              </a>{' '}
              ili putem{' '}
              <Link href="/#contact" style={{ color: GOLD }}>
                kontakt forme
              </Link>
              .
            </p>
          </Section>
        </div>

        <div style={{ marginTop: '40px', textAlign: 'center' }}>
          <Link href="/" style={{ color: GOLD, textDecoration: 'none', fontWeight: 600 }}>
            ← Vrati se na početnu stranicu
          </Link>
        </div>
      </div>

      <footer
        style={{
          borderTop: '0.5px solid rgba(212,175,55,.1)',
          padding: '24px',
          textAlign: 'center',
          color: 'rgba(245,240,232,.25)',
          fontSize: '12px',
          display: 'flex',
          justifyContent: 'center',
          alignItems: 'center',
          gap: '14px',
          flexWrap: 'wrap',
        }}
      >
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