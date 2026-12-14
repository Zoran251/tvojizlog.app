'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { BrandLogo } from '@/components/brand-logo'

const gold = '#d4af37'
const text = '#f5f0e8'
const muted = 'rgba(245,240,232,.55)'
const goldBorder = 'rgba(212,175,55,.22)'

const cardStyle: React.CSSProperties = {
  background: '#161616', border: `0.5px solid ${goldBorder}`, borderRadius: '16px', padding: '24px'
}

const btnGold: React.CSSProperties = {
  background: `linear-gradient(135deg,${gold},#b8960c)`, color: '#0a0a0a',
  border: 'none', padding: '10px 20px', borderRadius: '10px',
  fontWeight: 600, fontSize: '13px', cursor: 'pointer', fontFamily: 'sans-serif'
}

const btnOutline: React.CSSProperties = {
  background: 'transparent', color: muted, border: `0.5px solid ${goldBorder}`,
  padding: '10px 20px', borderRadius: '10px', fontSize: '13px',
  cursor: 'pointer', fontFamily: 'sans-serif'
}

const DJELATNOSTI_DEMO = [
  { id: 'frizer', naziv: 'Frizer & Barber', icon: '💈', salonNaziv: 'Salon Elegance', grad: 'Banja Luka', tip: 'salon', desc: 'Moderan frizerski i barber salon sa upravljanjem terminima i formulama boja.' },
  { id: 'kozmetika', naziv: 'Kozmetika & Spa', icon: '✨', salonNaziv: 'Aura Beauty', grad: 'Sarajevo', tip: 'salon', desc: 'Kozmetički salon i spa centar sa praćenjem tretmana i paketa.' },
  { id: 'grumer', naziv: 'Grumer za ljubimce', icon: '🐕', salonNaziv: 'Paw Spa', grad: 'Banja Luka', tip: 'ljubimci', desc: 'Salon za njegu i uljepšavanje kućnih ljubimaca sa kartonima i napomenama o ponašanju.' },
  { id: 'veterinar', naziv: 'Veterinarska stanica', icon: '🩺', salonNaziv: 'VetCare Ambulanta', grad: 'Banja Luka', tip: 'veterinar', desc: 'Veterinarska ambulanta sa kartonima pacijenata, istorijom posjeta i vakcinama.' },
]

type TerminItem = {
  time: string
  client: string
  pet?: string
  service: string
  status: string
  note?: string
}

export default function DemoDashboard() {
  const [djelatnost, setDjelatnost] = useState('frizer')
  const [aktivan, setAktivan] = useState('pregled')
  const [toast, setToast] = useState('')
  const [toastShow, setToastShow] = useState(false)

  useEffect(() => {
    const param = new URLSearchParams(window.location.search).get('djelatnost')
    if (param && DJELATNOSTI_DEMO.some((d) => d.id === param)) {
      setDjelatnost(param)
      setAktivan('pregled')
    }
  }, [])

  function showToast(msg: string) {
    setToast(msg)
    setToastShow(true)
    setTimeout(() => setToastShow(false), 2500)
  }

  const currentSalon = DJELATNOSTI_DEMO.find(d => d.id === djelatnost) || DJELATNOSTI_DEMO[0]
  const isVetOrGroomer = currentSalon.tip === 'veterinar' || currentSalon.tip === 'ljubimci'

  const navItems = isVetOrGroomer ? [
    { id: 'pregled', icon: '🏠', label: 'Pregled' },
    { id: 'analitika', icon: '📊', label: 'Analitika' },
    { id: 'kartoni', icon: '🐾', label: 'Kartoni ljubimaca' },
    { id: 'posjete', icon: '📋', label: 'Evidencija posjeta' },
    { id: 'usluge', icon: currentSalon.icon, label: 'Usluge i pregledi' },
    { id: 'zaposleni', icon: '🩺', label: 'Veterinari i osoblje' },
    { id: 'lager', icon: '💉', label: 'Lijekovi i vakcine' },
    { id: 'termini', icon: '📅', label: 'Zakazani termini' },
    { id: 'recenzije', icon: '⭐', label: 'Recenzije' },
    { id: 'stranica', icon: '🔗', label: 'Javni izlog' },
  ] : [
    { id: 'pregled', icon: '🏠', label: 'Pregled' },
    { id: 'analitika', icon: '📊', label: 'Analitika' },
    { id: 'klijenti', icon: '👤', label: 'Kartoni klijenata' },
    { id: 'usluge', icon: currentSalon.icon, label: 'Usluge' },
    { id: 'zaposleni', icon: '✂️', label: 'Zaposleni i smjene' },
    { id: 'lager', icon: '📦', label: 'Lager i zalihe' },
    { id: 'termini', icon: '📅', label: 'Termini' },
    { id: 'recenzije', icon: '⭐', label: 'Recenzije' },
    { id: 'stranica', icon: '🔗', label: 'Javni izlog' },
    { id: 'lojalnost', icon: '🎁', label: 'Lojalnost' },
  ]

  const renderContent = () => {
    switch (aktivan) {
      case 'pregled': {
        const statsList = isVetOrGroomer ? [
          { icon: '📅', value: '7', label: 'Pregleda danas' },
          { icon: '🐾', value: '412', label: 'Kartona ljubimaca' },
          { icon: '💉', value: '18', label: 'Vakcinacija ove sedmice' },
          { icon: '⭐', value: '4.9', label: 'Prosječna ocjena' },
        ] : [
          { icon: '📅', value: '9', label: 'Termini danas' },
          { icon: '💈', value: '14', label: 'Usluge salona' },
          { icon: '📦', value: '37', label: 'Artikala u lageru' },
          { icon: '👥', value: '184', label: 'Aktivnih klijenata' },
        ]

        const terminiList: TerminItem[] = isVetOrGroomer ? [
          { time: '09:00', client: 'Marko P.', pet: 'Rex (Njemački ovčar, 32kg)', service: 'Godišnja vakcinacija', status: 'potvrđen', note: 'Alergičan na penicilin' },
          { time: '10:30', client: 'Ivana S.', pet: 'Maza (Pudlica, 7kg)', service: 'Higijensko šišanje', status: 'u toku', note: 'Malo nervozna' },
          { time: '12:00', client: 'Dejan M.', pet: 'Bobi (Mačka, 4.2kg)', service: 'Kontrola rane', status: 'zakazano', note: 'Uredan nalaz' },
        ] : [
          { time: '09:30', client: 'Ana Marković', service: 'Žensko šišanje i feniranje', status: 'potvrđen' },
          { time: '11:00', client: 'Mina Petrović', service: 'Bojenje izrastka (#6.1)', status: 'u toku' },
          { time: '13:15', client: 'Jovana Ilić', service: 'Manikir gel', status: 'potvrđen' },
        ]

        return (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <div style={{ background: 'rgba(212,175,55,.06)', border: `0.5px solid ${goldBorder}`, borderRadius: '12px', padding: '16px', marginBottom: '8px' }}>
              <div style={{ fontSize: '12px', color: gold, textTransform: 'uppercase', letterSpacing: '0.1em', marginBottom: '4px' }}>Aktivni demo profil</div>
              <div style={{ fontSize: '18px', fontWeight: 700, color: text }}>{currentSalon.salonNaziv} ({currentSalon.naziv})</div>
              <div style={{ fontSize: '13px', color: muted, marginTop: '4px' }}>{currentSalon.desc}</div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: '12px' }}>
              {statsList.map(s => (
                <div key={s.label} style={cardStyle}>
                  <div style={{ fontSize: '22px', marginBottom: '8px' }}>{s.icon}</div>
                  <div style={{ fontSize: '26px', color: gold, fontWeight: 700 }}>{s.value}</div>
                  <div style={{ color: muted, fontSize: '12px' }}>{s.label}</div>
                </div>
              ))}
            </div>

            <div style={cardStyle}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px' }}>
                <h3 style={{ fontSize: '15px', fontWeight: 500 }}>
                  {isVetOrGroomer ? 'Današnji pacijenti i termini' : 'Današnji termini salona'}
                </h3>
                <button style={{ ...btnOutline, padding: '6px 12px', fontSize: '11px' }} onClick={() => showToast('Demo: Novi unos')}>+ Dodaj termin</button>
              </div>
              {terminiList.map(t => (
                <div key={t.time + t.client} style={{ display: 'flex', justifyContent: 'space-between', gap: '12px', padding: '12px 0', borderTop: '0.5px solid rgba(255,255,255,.06)', alignItems: 'center' }}>
                  <div>
                    <div style={{ fontWeight: 600, fontSize: '14px' }}>{t.time} · {t.client} {t.pet && <span style={{ color: gold }}>({t.pet})</span>}</div>
                    <div style={{ color: muted, fontSize: '12px', marginTop: '3px' }}>{t.service} {t.note && <span style={{ color: '#e07a7a' }}>— ⚠️ {t.note}</span>}</div>
                  </div>
                  <span style={{ color: t.status === 'potvrđen' ? '#7ddf9a' : gold, fontSize: '11px', padding: '4px 10px', borderRadius: '20px', background: t.status === 'potvrđen' ? 'rgba(125,223,154,.1)' : 'rgba(212,175,55,.1)' }}>
                    {t.status}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )
      }

      case 'analitika':
        return (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '12px' }}>
              {[
                { label: 'Ukupan prihod (30 dana)', value: isVetOrGroomer ? '492.000 RSD' : '346.500 RSD' },
                { label: 'Rashodi / Materijal', value: isVetOrGroomer ? '145.000 RSD' : '89.200 RSD' },
                { label: 'Neto dobit', value: isVetOrGroomer ? '347.000 RSD' : '257.300 RSD' },
                { label: 'Broj usluga/pacijenata', value: isVetOrGroomer ? '124' : '98' },
              ].map(s => (
                <div key={s.label} style={cardStyle}>
                  <div style={{ fontSize: '13px', color: muted, marginBottom: '8px' }}>{s.label}</div>
                  <div style={{ fontSize: '22px', color: gold, fontWeight: 700 }}>{s.value}</div>
                </div>
              ))}
            </div>
            <div style={cardStyle}>
              <h3 style={{ fontSize: '15px', fontWeight: 500, marginBottom: '14px' }}>Analitika posjeta i prometa po danima ({currentSalon.salonNaziv})</h3>
              <div style={{ display: 'flex', gap: '8px', alignItems: 'flex-end' }}>
                {[{ d: 'Pon', v: 19 }, { d: 'Uto', v: 26 }, { d: 'Sri', v: 22 }, { d: 'Čet', v: 31 }, { d: 'Pet', v: 35 }, { d: 'Sub', v: 28 }].map(day => (
                  <div key={day.d} style={{ flex: 1, textAlign: 'center' }}>
                    <div style={{ height: `${day.v * 2.5}px`, background: `linear-gradient(180deg,${gold},#b8960c)`, borderRadius: '6px 6px 0 0', minHeight: '20px' }} />
                    <div style={{ fontSize: '11px', color: muted, marginTop: '6px' }}>{day.d}</div>
                    <div style={{ fontSize: '10px', color: gold }}>{day.v}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )

      case 'kartoni':
        return (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <div style={cardStyle}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px' }}>
                <h3 style={{ fontSize: '15px', fontWeight: 500 }}>🐾 Kartoni kućnih ljubimaca i pacijenata ({currentSalon.salonNaziv})</h3>
                <button style={btnGold} onClick={() => showToast('Demo: Dodavanje novog kartona ljubimca')}>+ Novi karton</button>
              </div>
              <p style={{ fontSize: '12px', color: muted, marginBottom: '16px' }}>
                Specijalizovani karton za veterinare i grumere: ime ljubimca, vrsta, rasa, kilaža, napomene o alergijama i ponašanju, saglasnosti i zakonski rokovi čuvanja.
              </p>
              {[
                { name: 'Rex', species: 'Pas (Njemački ovčar)', weight: '32.5 kg', owner: 'Marko Petrović', allergies: 'Alergičan na penicilin. Miran pri pregledu.', consent: 'Saglasnost potpisana (v. 1.2)' },
                { name: 'Maza', species: 'Pas (Pudlica)', weight: '7.2 kg', owner: 'Ivana Savić', allergies: 'Nema poznatih alergija. Osjetljive šape.', consent: 'Saglasnost potpisana (v. 1.2)' },
                { name: 'Bobi', species: 'Mačka (Domaća kratkodlaka)', weight: '4.1 kg', owner: 'Dejan Marković', allergies: 'Malo uplašen u ambulanti.', consent: 'Saglasnost potpisana (v. 1.2)' },
              ].map(p => (
                <div key={p.name} style={{ padding: '16px 0', borderTop: '0.5px solid rgba(255,255,255,.06)' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '12px' }}>
                    <div>
                      <div style={{ fontSize: '16px', fontWeight: 700, color: gold }}>{p.name} <span style={{ fontSize: '12px', color: muted, fontWeight: 400 }}>({p.species}, {p.weight})</span></div>
                      <div style={{ fontSize: '13px', color: text, marginTop: '4px' }}>Vlasnik: <strong>{p.owner}</strong></div>
                      <div style={{ fontSize: '12px', color: '#e07a7a', marginTop: '3px' }}>⚠️ {p.allergies}</div>
                      <div style={{ fontSize: '11px', color: '#7ddf9a', marginTop: '3px' }}>✓ {p.consent}</div>
                    </div>
                    <div style={{ display: 'flex', gap: '8px' }}>
                      <button style={{ ...btnOutline, padding: '6px 12px', fontSize: '11px' }} onClick={() => showToast(`Izvoz kartona za ${p.name}`)}>Izvoz JSON</button>
                      <button style={{ ...btnGold, padding: '6px 12px', fontSize: '11px' }} onClick={() => showToast(`Otvaram istoriju posjeta za ${p.name}`)}>Istorija posjeta</button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )

      case 'posjete':
        return (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <div style={cardStyle}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px' }}>
                <h3 style={{ fontSize: '15px', fontWeight: 500 }}>📋 Evidencija posjeta i medicinski nalazi ({currentSalon.salonNaziv})</h3>
                <button style={btnGold} onClick={() => showToast('Demo: Unos nove posjete')}>+ Nova posjeta / Nalaz</button>
              </div>
              <p style={{ fontSize: '12px', color: muted, marginBottom: '16px' }}>
                Unos urađenog zahvata, kliničkog nalaza, preporuke terapije i automatskog datuma sljedeće kontrole.
              </p>
              {[
                { pet: 'Rex', date: '12.12.2026.', summary: 'Godišnja vakcinacija protiv bjesnila i zaraznih bolesti', findings: 'Uredan nalaz, temperatura normalna, limfni čvorovi mirni.', recommendation: 'Ponoviti za 12 mjeseci.', nextCheck: '12.12.2027.' },
                { pet: 'Maza', date: '10.12.2026.', summary: 'Higijensko šišanje i čišćenje ušiju', findings: 'Blaga upala desnog uha.', recommendation: 'Kapi Oטי-Free 5 dana 2x dnevno.', nextCheck: '17.12.2026.' },
              ].map((v, i) => (
                <div key={i} style={{ padding: '16px 0', borderTop: '0.5px solid rgba(255,255,255,.06)' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '6px' }}>
                    <strong style={{ color: gold, fontSize: '14px' }}>{v.pet} — {v.summary}</strong>
                    <span style={{ fontSize: '12px', color: muted }}>{v.date}</span>
                  </div>
                  <div style={{ fontSize: '13px', color: 'rgba(245,240,232,.8)', marginBottom: '4px' }}><strong>Nalaz:</strong> {v.findings}</div>
                  <div style={{ fontSize: '13px', color: 'rgba(245,240,232,.8)', marginBottom: '6px' }}><strong>Preporuka:</strong> {v.recommendation}</div>
                  {v.nextCheck && <div style={{ fontSize: '12px', color: '#7ddf9a' }}>⏰ Sljedeća kontrola: {v.nextCheck}</div>}
                </div>
              ))}
            </div>
          </div>
        )

      case 'klijenti':
        return (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <div style={cardStyle}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px' }}>
                <h3 style={{ fontSize: '15px', fontWeight: 500 }}>👤 Kartoni klijenata i formule boja ({currentSalon.salonNaziv})</h3>
                <button style={btnGold} onClick={() => showToast('Demo: Dodavanje klijenta')}>+ Novi klijent</button>
              </div>
              {[
                { name: 'Ana Marković', phone: '062/111-222', formula: 'Farba #6.1 + Hidrogen 6% (vrijeme: 35 min)', notes: 'Osjetljivo vlasište, voli tople tonove' },
                { name: 'Mina Petrović', phone: '063/333-444', formula: 'Balayage kestenjasti tonovi', notes: 'Dolazi na 6 sedmica' },
              ].map(c => (
                <div key={c.name} style={{ padding: '14px 0', borderTop: '0.5px solid rgba(255,255,255,.06)' }}>
                  <div style={{ fontWeight: 600, fontSize: '14px', color: gold }}>{c.name} <span style={{ color: muted, fontSize: '12px' }}>({c.phone})</span></div>
                  <div style={{ fontSize: '12px', color: text, marginTop: '4px' }}><strong>Formula / Bilješka:</strong> {c.formula}</div>
                  <div style={{ fontSize: '12px', color: muted, marginTop: '2px' }}>{c.notes}</div>
                </div>
              ))}
            </div>
          </div>
        )

      case 'usluge': {
        const uslugeList = isVetOrGroomer ? [
          { name: 'Godišnji sistematski pregled', price: '3.500 RSD', dur: '30 min' },
          { name: 'Vakcinacija protiv bjesnila', price: '3.000 RSD', dur: '20 min' },
          { name: 'Kupanje i higijensko šišanje', price: '4.200 RSD', dur: '60 min' },
          { name: 'Ultrazvučna dijagnostika', price: '5.500 RSD', dur: '45 min' },
        ] : [
          { name: 'Žensko šišanje i stilizovanje', price: '2.200 RSD', dur: '45 min' },
          { name: 'Feniranje', price: '1.500 RSD', dur: '30 min' },
          { name: 'Bojenje izrastka', price: '4.500 RSD', dur: '60 min' },
          { name: 'Manikir gel', price: '2.800 RSD', dur: '45 min' },
        ]

        return (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <div style={cardStyle}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px' }}>
                <h3 style={{ fontSize: '15px', fontWeight: 500 }}>{currentSalon.icon} Usluge i cjenovnik ({currentSalon.salonNaziv})</h3>
                <button style={btnGold} onClick={() => showToast('Demo: Dodavanje usluge')}>+ Dodaj uslugu</button>
              </div>
              {uslugeList.map(u => (
                <div key={u.name} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '12px 0', borderTop: '0.5px solid rgba(255,255,255,.06)' }}>
                  <div><strong style={{ fontSize: '14px' }}>{u.name}</strong></div>
                  <div style={{ display: 'flex', gap: '20px', alignItems: 'center' }}>
                    <span style={{ color: muted, fontSize: '12px' }}>{u.dur}</span>
                    <span style={{ color: gold, fontWeight: 600, fontSize: '14px' }}>{u.price}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )
      }

      case 'zaposleni':
        return (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <div style={cardStyle}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px' }}>
                <h3 style={{ fontSize: '15px', fontWeight: 500 }}>{isVetOrGroomer ? '🩺 Veterinari i osoblje' : '✂️ Zaposleni i radne smjene'} ({currentSalon.salonNaziv})</h3>
                <button style={btnGold} onClick={() => showToast('Demo: Dodavanje zaposlenog')}>+ Dodaj zaposlenog</button>
              </div>
              {[
                { name: isVetOrGroomer ? 'Dr vet. Aleksandar Ilić' : 'Marija Petrović', role: isVetOrGroomer ? 'Specijalista hirurgije' : 'Master frizer', schedule: 'Smjena: 08:00–16:00 · Pauza: 12:00–12:30' },
                { name: isVetOrGroomer ? 'Dr vet. Jelena Novaković' : 'Jelena Nikolić', role: isVetOrGroomer ? 'Veterinarski tehničar' : 'Stilista', schedule: 'Smjena: 12:00–20:00 · Pauza: 16:00–16:30' },
              ].map(z => (
                <div key={z.name} style={{ display: 'flex', alignItems: 'center', gap: '12px', padding: '12px 0', borderTop: '0.5px solid rgba(255,255,255,.06)' }}>
                  <div style={{ width: '40px', height: '40px', borderRadius: '50%', background: 'rgba(212,175,55,.15)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '16px' }}>👤</div>
                  <div style={{ flex: 1 }}>
                    <div><strong>{z.name}</strong></div>
                    <div style={{ color: muted, fontSize: '12px' }}>{z.role}</div>
                    <div style={{ color: gold, fontSize: '11px', marginTop: '2px' }}>{z.schedule}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )

      case 'lager': {
        const lagerList = isVetOrGroomer ? [
          { name: 'Vakcine protiv bjesnila (Nobivac)', amount: '32 doze', min: '10 doza', low: false },
          { name: 'Sterilne gaze i konci', amount: '12 pak', min: '5 pak', low: false },
          { name: 'Lidokain sprej 10%', amount: '1 bočica', min: '3 bočice', low: true },
        ] : [
          { name: 'Farba #6.1', amount: '8 kom', min: '4 kom', low: false },
          { name: 'Hidrogen 6%', amount: '1.2 L', min: '1 L', low: false },
          { name: 'Maska za kosu keratin', amount: '180 ml', min: '200 ml', low: true },
        ]

        return (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <div style={cardStyle}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px' }}>
                <h3 style={{ fontSize: '15px', fontWeight: 500 }}>{isVetOrGroomer ? '💉 Lijekovi, vakcine i potrošni materijal' : '📦 Lager boja, šampona i preparata'} ({currentSalon.salonNaziv})</h3>
                <button style={btnGold} onClick={() => showToast('Demo: Dodavanje artikla')}>+ Dodaj artikal</button>
              </div>
              {lagerList.map(a => (
                <div key={a.name} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '12px 0', borderTop: '0.5px solid rgba(255,255,255,.06)' }}>
                  <div>
                    <div style={{ fontWeight: a.low ? 600 : 400 }}>{a.name} {a.low && <span style={{ color: '#e07a7a', fontSize: '11px' }}>(niska zaliha)</span>}</div>
                    <div style={{ color: muted, fontSize: '11px' }}>Min zaliha: {a.min}</div>
                  </div>
                  <span style={{ color: a.low ? '#e07a7a' : gold, fontWeight: 700 }}>{a.amount}</span>
                </div>
              ))}
            </div>
          </div>
        )
      }

      case 'termini':
        return (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <div style={cardStyle}>
              <h3 style={{ fontSize: '15px', fontWeight: 500, marginBottom: '14px' }}>📅 Kalendar i raspored termina ({currentSalon.salonNaziv})</h3>
              {[
                { time: '09:00', client: 'Marko Petrović', service: isVetOrGroomer ? 'Godišnji pregled (Rex)' : 'Šišanje', status: 'potvrđen' },
                { time: '10:30', client: 'Ivana Savić', service: isVetOrGroomer ? 'Vakcinacija (Maza)' : 'Feniranje', status: 'potvrđen' },
                { time: '12:00', client: 'Dejan Marković', service: isVetOrGroomer ? 'Kontrola rane (Bobi)' : 'Bojenje izrastka', status: 'ceka' },
              ].map(t => (
                <div key={t.time + t.client} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '12px 0', borderTop: '0.5px solid rgba(255,255,255,.06)' }}>
                  <div>
                    <div style={{ fontWeight: 600, fontSize: '14px' }}>{t.time} · {t.client}</div>
                    <div style={{ color: muted, fontSize: '12px' }}>{t.service}</div>
                  </div>
                  <span style={{ color: '#7ddf9a', fontSize: '11px', padding: '4px 10px', borderRadius: '20px', background: 'rgba(125,223,154,.1)' }}>
                    {t.status}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )

      case 'recenzije':
        return (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <div style={cardStyle}>
              <h3 style={{ fontSize: '15px', fontWeight: 500, marginBottom: '14px' }}>⭐ Recenzije i utisci klijenata (4.9 / 5.0) — {currentSalon.salonNaziv}</h3>
              {[
                { name: 'Ana M.', rating: 5, comment: 'Izuzetno stručno osoblje, sve pohvale za pristupačnost i brzinu.' },
                { name: 'Stefan K.', rating: 5, comment: 'Online zakazivanje štedi mnogo vremena.' },
              ].map(r => (
                <div key={r.name} style={{ padding: '12px 0', borderTop: '0.5px solid rgba(255,255,255,.06)' }}>
                  <div style={{ color: gold, fontSize: '13px', marginBottom: '4px' }}>{'★'.repeat(r.rating)} <span style={{ color: muted, fontSize: '12px' }}>— {r.name}</span></div>
                  <p style={{ fontSize: '13px', color: 'rgba(245,240,232,.7)', margin: 0 }}>{r.comment}</p>
                </div>
              ))}
            </div>
          </div>
        )

      case 'stranica': {
        const publicDemoUrl = typeof window !== 'undefined' ? `${window.location.origin}/${currentSalon.id}-demo` : `https://www.tvojizlog.app/${currentSalon.id}-demo`
        return (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <div style={cardStyle}>
              <h3 style={{ fontSize: '15px', fontWeight: 500, marginBottom: '14px' }}>🔗 Javni izlog stranica ({currentSalon.salonNaziv})</h3>
              <p style={{ fontSize: '12px', color: muted, marginBottom: '16px' }}>
                Jedinstveni link koji vaši klijenti koriste za online zakazivanje termina i pregled usluga.
              </p>
              <div style={{ background: 'rgba(212,175,55,.08)', border: `0.5px solid ${goldBorder}`, borderRadius: '12px', padding: '16px', marginBottom: '16px' }}>
                <div style={{ fontSize: '11px', color: muted, marginBottom: '4px' }}>JAVNI LINK</div>
                <div style={{ fontSize: '15px', color: gold, fontWeight: 600 }}>{publicDemoUrl}</div>
              </div>
              <button style={btnGold} onClick={() => { navigator.clipboard.writeText(publicDemoUrl); showToast('Link kopiran!') }}>
                Kopiraj link
              </button>
            </div>
          </div>
        )
      }

      case 'lojalnost':
        return (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <div style={cardStyle}>
              <h3 style={{ fontSize: '15px', fontWeight: 500, marginBottom: '14px' }}>🎁 Program lojalnosti ({currentSalon.salonNaziv})</h3>
              <p style={{ fontSize: '12px', color: muted, lineHeight: 1.55, marginBottom: '16px' }}>
                Svaki <strong style={{ color: text }}>5. dolazak</strong> donosi popust od <strong style={{ color: gold }}>15%</strong>.
              </p>
              <div style={{ fontSize: '13px', color: '#7ddf9a' }}>✓ Program lojalnosti aktivan.</div>
            </div>
          </div>
        )

      default:
        return null
    }
  }

  return (
    <div style={{ minHeight: '100vh', background: '#0a0a0a', color: text, fontFamily: 'sans-serif', display: 'flex', flexDirection: 'column', position: 'relative' }}>
      <style>{`
        .nav-item {
          cursor: pointer !important;
          display: flex !important;
          align-items: center !important;
          gap: 10px !important;
          padding: 10px 14px !important;
          border-radius: 10px !important;
          transition: all .2s !important;
          font-size: 14px !important;
          color: rgba(245,240,232,.5) !important;
          border: 0.5px solid transparent !important;
          user-select: none !important;
          pointer-events: auto !important;
        }
        .nav-item:hover {
          background: rgba(212,175,55,.06) !important;
          color: rgba(245,240,232,.8) !important;
        }
        .nav-item.active {
          background: rgba(212,175,55,.12) !important;
          color: #d4af37 !important;
          border-color: rgba(212,175,55,.2) !important;
        }
        .djel-btn {
          cursor: pointer !important;
          padding: 8px 14px !important;
          border-radius: 8px !important;
          font-size: 13px !important;
          font-weight: 600 !important;
          transition: all .2s !important;
          border: 0.5px solid rgba(212,175,55,.2) !important;
          background: #161616 !important;
          color: rgba(245,240,232,.7) !important;
          user-select: none !important;
          pointer-events: auto !important;
        }
        .djel-btn:hover {
          border-color: #d4af37 !important;
          color: #f5f0e8 !important;
          background: rgba(212,175,55,.08) !important;
        }
        .djel-btn.active {
          background: linear-gradient(135deg,#d4af37,#b8960c) !important;
          color: #0a0a0a !important;
          border-color: transparent !important;
          box-shadow: 0 4px 15px rgba(212,175,55,.3) !important;
        }
      `}</style>

      {/* Top navbar */}
      <nav style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '16px 24px', borderBottom: `0.5px solid ${goldBorder}`, background: 'rgba(10,10,10,.97)', position: 'relative', zIndex: 50, flexWrap: 'wrap', gap: '16px' }}>
        <Link href="/" style={{ textDecoration: 'none' }}>
          <BrandLogo variant="nav" />
        </Link>
        <div style={{ display: 'flex', gap: '16px', alignItems: 'center', flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            {DJELATNOSTI_DEMO.map(d => (
              <button
                key={d.id}
                type="button"
                className={`djel-btn${djelatnost === d.id ? ' active' : ''}`}
                onClick={(e) => {
                  e.preventDefault()
                  e.stopPropagation()
                  setDjelatnost(d.id)
                  setAktivan('pregled')
                }}
              >
                {d.icon} {d.naziv}
              </button>
            ))}
          </div>
          <Link href="/registracija" style={{ background: `linear-gradient(135deg,${gold},#b8960c)`, color: '#0a0a0a', padding: '10px 20px', borderRadius: '999px', fontWeight: 700, textDecoration: 'none', fontSize: '13px' }}>
            Kreiraj svoj salon
          </Link>
        </div>
      </nav>

      {/* Main layout */}
      <div style={{ display: 'flex', flex: 1, minHeight: 'calc(100vh - 70px)' }}>
        <aside style={{ width: '260px', borderRight: `0.5px solid ${goldBorder}`, padding: '20px 12px', display: 'flex', flexDirection: 'column', gap: '4px', flexShrink: 0, background: '#0d0d0d' }}>
          <div style={{ padding: '10px 14px', marginBottom: '10px' }}>
            <div style={{ color: gold, fontSize: '16px', fontWeight: 700 }}>{currentSalon.salonNaziv}</div>
            <div style={{ color: muted, fontSize: '11px', marginTop: '4px' }}>📍 {currentSalon.grad} · {isVetOrGroomer ? 'Veterinarski / Pet Modul' : 'Salon Modul'}</div>
          </div>
          {navItems.map(item => (
            <div
              key={item.id}
              role="button"
              tabIndex={0}
              className={`nav-item${aktivan === item.id ? ' active' : ''}`}
              onClick={(e) => {
                e.preventDefault()
                e.stopPropagation()
                setAktivan(item.id)
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  setAktivan(item.id)
                }
              }}
            >
              <span style={{ fontSize: '16px' }}>{item.icon}</span>
              <span>{item.label}</span>
            </div>
          ))}
        </aside>

        <main style={{ flex: 1, padding: '28px', minWidth: 0, background: '#0a0a0a' }}>
          <div style={{ background: 'rgba(212,175,55,.08)', border: `0.5px solid ${goldBorder}`, borderRadius: '10px', padding: '12px 16px', marginBottom: '20px', fontSize: '13px', color: gold, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
            <span>🔒 Demo režim: Prikaz za djelatnost <strong style={{ color: text }}>{currentSalon.naziv}</strong> ({currentSalon.salonNaziv}). {isVetOrGroomer ? 'Uključuje kartone ljubimaca, alergije, posjete i zakonske rokove čuvanja.' : 'Uključuje kartone klijenata i formule boja.'}</span>
            <Link href="/registracija" style={{ color: gold, fontWeight: 700, textDecoration: 'underline' }}>Pokreni besplatno →</Link>
          </div>

          <h2 style={{ margin: '0 0 20px', fontSize: '20px', fontWeight: 600 }}>
            {navItems.find(n => n.id === aktivan)?.icon} {navItems.find(n => n.id === aktivan)?.label}
          </h2>

          {renderContent()}
        </main>
      </div>

      {/* Toast notification */}
      {toastShow && (
        <div style={{ position: 'fixed', bottom: 24, right: 24, background: '#1a1a1a', border: `0.5px solid ${goldBorder}`, borderRadius: 12, padding: '12px 20px', fontSize: 13, color: gold, zIndex: 9999, boxShadow: '0 8px 30px rgba(0,0,0,0.5)' }}>
          🔒 {toast}
        </div>
      )}
    </div>
  )
}
