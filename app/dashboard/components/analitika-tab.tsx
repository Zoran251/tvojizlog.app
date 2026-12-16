'use client'

import React from 'react'
import { getPublicSiteBase } from '@/lib/public-site-url'
import {
  GODISNJA_CIJENA_EUR,
  GODISNJA_CIJENA_SA_REF_EUR,
  PREPORUKE_ZA_POPUST,
  godisnjaCijenaZaBrojPreporuka,
} from '@/lib/salon-referral'
import { formatDatumBelgrad, formatVremeBelgrad } from '@/lib/termin-belgrade-vreme'
import type {
  AnalitikaPeriod,
  DashboardStyles,
  RashodRow,
  SalonRow,
  TerminRow,
  UslugaRow,
  ZaposleniRow,
} from '../types'

const ANALITIKA_BEZ_ZAPOSLENOG = '__bez_zaposlenog__'

function klijentGrupacijaKljuc(t: TerminRow): string {
  const cid = t.client_id
  if (cid) return `c:${cid}`
  const tel = (t.telefon_klijenta || '').replace(/\D/g, '')
  return `t:${tel}|${(t.ime_klijenta || '').trim().toLowerCase()}`
}

function prometTerminaUSalonu(t: TerminRow, uslugeMap: Map<string, UslugaRow>): number {
  if (!t.usluga_id) return 0
  const u = uslugeMap.get(t.usluga_id)
  return u ? Number(u.cijena) : 0
}

interface AnalitikaTabProps {
  styles: DashboardStyles
  salon: SalonRow | null
  usluge: UslugaRow[]
  termini: TerminRow[]
  rashodi: RashodRow[]
  zaposleni: ZaposleniRow[]
  preporuceneSalone: { naziv: string; created_at: string | null }[]
  analitikaPeriod: AnalitikaPeriod
  setAnalitikaPeriod: (p: AnalitikaPeriod) => void
  referalKopiran: boolean
  setReferalKopiran: (v: boolean) => void
  analitikaZaposleniDetaljKljuc: string | null
  setAnalitikaZaposleniDetaljKljuc: React.Dispatch<React.SetStateAction<string | null>>
  analitikaKlijentDetaljKljuc: string | null
  setAnalitikaKlijentDetaljKljuc: (v: string | null) => void
  showNoviRashod: boolean
  setShowNoviRashod: (v: boolean) => void
  noviRashod: { naziv: string; iznos: string; kategorija: string; datum: string; napomena: string }
  setNoviRashod: React.Dispatch<
    React.SetStateAction<{ naziv: string; iznos: string; kategorija: string; datum: string; napomena: string }>
  >
  rashodGreska: string
  setRashodGreska: (v: string) => void
  dodajRashod: () => Promise<void>
  obrisiRashod: (id: string) => Promise<void>
  isVetOrGrumer?: boolean
}

export default function AnalitikaTab({
  styles,
  salon,
  usluge,
  termini,
  rashodi,
  zaposleni,
  preporuceneSalone,
  analitikaPeriod,
  setAnalitikaPeriod,
  referalKopiran,
  setReferalKopiran,
  analitikaZaposleniDetaljKljuc,
  setAnalitikaZaposleniDetaljKljuc,
  analitikaKlijentDetaljKljuc,
  setAnalitikaKlijentDetaljKljuc,
  showNoviRashod,
  setShowNoviRashod,
  noviRashod,
  setNoviRashod,
  rashodGreska,
  setRashodGreska,
  dodajRashod,
  obrisiRashod,
  isVetOrGrumer = false,
}: AnalitikaTabProps) {
  const { gold, goldFaint, goldBorder, muted, text, inputStyle, labelStyle, cardStyle, btnGold, btnOutline } = styles
  const [manualReferralUrl, setManualReferralUrl] = React.useState('')

  const now = new Date()
  const periodStart = (() => {
    switch (analitikaPeriod) {
      case 'danas': {
        const d = new Date(now)
        d.setHours(0, 0, 0, 0)
        return d
      }
      case 'sedmica': {
        const d = new Date(now)
        d.setDate(d.getDate() - 7)
        return d
      }
      case 'mesec': {
        const d = new Date(now)
        d.setMonth(d.getMonth() - 1)
        return d
      }
      case 'godina': {
        const d = new Date(now)
        d.setFullYear(d.getFullYear() - 1)
        return d
      }
      default:
        return new Date(0)
    }
  })()

  const uslugeMap = new Map(usluge.map((u) => [u.id, u]))
  const relevantTermini = termini.filter((t) => {
    const d = new Date(t.datum_vrijeme)
    return d >= periodStart && (t.status === 'potvrđen' || t.status === 'završen')
  })
  const prihod = relevantTermini.reduce((sum, t) => {
    const u = t.usluga_id ? uslugeMap.get(t.usluga_id) : null
    return sum + (u ? Number(u.cijena) : 0)
  }, 0)

  const relevantRashodi = rashodi.filter((r) => {
    const d = new Date(r.datum + 'T12:00:00')
    return d >= periodStart
  })
  const ukupanRashod = relevantRashodi.reduce((sum, r) => sum + Number(r.iznos), 0)
  const profit = prihod - ukupanRashod

  const prihodPoUsluzi = new Map<string, { naziv: string; prihod: number; count: number }>()
  for (const t of relevantTermini) {
    const u = t.usluga_id ? uslugeMap.get(t.usluga_id) : null
    if (u) {
      const existing = prihodPoUsluzi.get(u.id)
      if (existing) {
        existing.prihod += Number(u.cijena)
        existing.count += 1
      } else {
        prihodPoUsluzi.set(u.id, { naziv: u.naziv, prihod: Number(u.cijena), count: 1 })
      }
    }
  }
  const topUsluge = Array.from(prihodPoUsluzi.values()).sort((a, b) => b.prihod - a.prihod)
  const maxPrihod = topUsluge.length > 0 ? topUsluge[0].prihod : 1

  const rashodPoKategoriji = new Map<string, number>()
  for (const r of relevantRashodi) {
    rashodPoKategoriji.set(r.kategorija, (rashodPoKategoriji.get(r.kategorija) || 0) + Number(r.iznos))
  }
  const topKategorije = Array.from(rashodPoKategoriji.entries()).sort((a, b) => b[1] - a[1])
  const maxRashod = topKategorije.length > 0 ? topKategorije[0][1] : 1

  const periodLabels: Record<AnalitikaPeriod, string> = {
    danas: 'Danas',
    sedmica: 'Ova sedmica',
    mesec: 'Ovaj mjesec',
    godina: 'Ova godina',
    svi: 'Svi podaci',
  }

  const klijentModalTermini =
    analitikaKlijentDetaljKljuc === null
      ? []
      : termini
          .filter((t) => {
            const d = new Date(t.datum_vrijeme)
            return (
              d >= periodStart &&
              (t.status === 'potvrđen' || t.status === 'završen') &&
              klijentGrupacijaKljuc(t) === analitikaKlijentDetaljKljuc
            )
          })
          .sort((a, b) => new Date(a.datum_vrijeme).getTime() - new Date(b.datum_vrijeme).getTime())
  const klijentModalUkupno = klijentModalTermini.reduce((s, t) => s + prometTerminaUSalonu(t, uslugeMap), 0)
  const klijentModalIme = (klijentModalTermini[0]?.ime_klijenta || '').trim() || 'Klijent'
  const klijentModalTel = (klijentModalTermini[0]?.telefon_klijenta || '').trim()

  const zaposleniImena = new Map(zaposleni.map((z) => [z.id, z.ime]))
  type ZaposleniAgregat = {
    storageKljuc: string
    ime: string
    brojTermina: number
    promet: number
    poUsluzi: { naziv: string; broj: number; promet: number }[]
  }

  const zaposleniGrupa = new Map<string | null, TerminRow[]>()
  for (const t of relevantTermini) {
    const zid = t.zaposleni_id ?? null
    if (!zaposleniGrupa.has(zid)) zaposleniGrupa.set(zid, [])
    zaposleniGrupa.get(zid)!.push(t)
  }

  const zaposleniAgregati: ZaposleniAgregat[] = []
  for (const [zid, lista] of zaposleniGrupa) {
    const storageKljuc = zid ?? ANALITIKA_BEZ_ZAPOSLENOG
    const ime = zid ? zaposleniImena.get(zid) || 'Zaposleni' : 'Bez dodijeljenog zaposlenog'
    let promet = 0
    const poUsluziMap = new Map<string, { naziv: string; broj: number; promet: number }>()
    for (const t of lista) {
      const c = prometTerminaUSalonu(t, uslugeMap)
      promet += c
      const uid = t.usluga_id || ''
      const u = t.usluga_id ? uslugeMap.get(t.usluga_id) : null
      const naziv = u?.naziv || 'Bez usluge'
      const cur = poUsluziMap.get(uid) || { naziv, broj: 0, promet: 0 }
      cur.naziv = naziv
      cur.broj += 1
      cur.promet += c
      poUsluziMap.set(uid, cur)
    }
    const poUsluzi = [...poUsluziMap.values()].sort((a, b) => b.promet - a.promet)
    zaposleniAgregati.push({
      storageKljuc,
      ime,
      brojTermina: lista.length,
      promet,
      poUsluzi,
    })
  }
  zaposleniAgregati.sort((a, b) => b.promet - a.promet || b.brojTermina - a.brojTermina)
  const maxZPromet = zaposleniAgregati.length > 0 ? Math.max(...zaposleniAgregati.map((r) => r.promet), 1) : 1

  type VerniRed = { kljuc: string; ime: string; broj: number; promet: number }
  const verniMapa = new Map<string, VerniRed>()
  for (const t of relevantTermini) {
    const key = klijentGrupacijaKljuc(t)
    const c = prometTerminaUSalonu(t, uslugeMap)
    const ime = (t.ime_klijenta || '').trim() || 'Nepoznato'
    const postoji = verniMapa.get(key)
    if (postoji) {
      postoji.broj += 1
      postoji.promet += c
    } else {
      verniMapa.set(key, { kljuc: key, ime, broj: 1, promet: c })
    }
  }
  const verniLista = [...verniMapa.values()].sort((a, b) => b.promet - a.promet || b.broj - a.broj).slice(0, 15)
  const maxVerniPromet = verniLista.length > 0 ? Math.max(...verniLista.map((v) => v.promet), 1) : 1

  const weeklyBarDays = React.useMemo(() => {
    const dayLabels = ['Ned', 'Pon', 'Uto', 'Sri', 'Čet', 'Pet', 'Sub']
    const buckets: { key: string; label: string; count: number }[] = []
    const base = new Date()
    for (let offset = 5; offset >= 0; offset -= 1) {
      const d = new Date(base)
      d.setDate(base.getDate() - offset)
      const yyyy = d.getFullYear()
      const mm = String(d.getMonth() + 1).padStart(2, '0')
      const dd = String(d.getDate()).padStart(2, '0')
      buckets.push({
        key: `${yyyy}-${mm}-${dd}`,
        label: dayLabels[d.getDay()],
        count: 0,
      })
    }
    const map = new Map(buckets.map((b) => [b.key, b]))
    for (const t of termini) {
      if (t.status === 'otkazan' || t.status === 'nije_dosao') continue
      const dt = new Date(t.datum_vrijeme)
      if (Number.isNaN(dt.getTime())) continue
      const yyyy = dt.getFullYear()
      const mm = String(dt.getMonth() + 1).padStart(2, '0')
      const dd = String(dt.getDate()).padStart(2, '0')
      const found = map.get(`${yyyy}-${mm}-${dd}`)
      if (found) found.count += 1
    }
    return buckets
  }, [termini])
  const weeklyBarTotal = weeklyBarDays.reduce((sum, b) => sum + b.count, 0)
  const weeklyBarMax = Math.max(...weeklyBarDays.map((b) => b.count), 1)

  return (
    <div className={isVetOrGrumer ? 'space-y-5 sm:space-y-6' : undefined} style={isVetOrGrumer ? undefined : { display: 'flex', flexDirection: 'column', gap: '16px' }}>
      <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
        {(Object.keys(periodLabels) as AnalitikaPeriod[]).map((p) => (
          <button
            key={p}
            type="button"
            onClick={() => setAnalitikaPeriod(p)}
            style={{ ...(analitikaPeriod === p ? btnGold : btnOutline), padding: '9px 14px', fontSize: '12px' }}
          >
            {periodLabels[p]}
          </button>
        ))}
      </div>

      {isVetOrGrumer ? (
        <>
          <div className="grid grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-4">
            {[
              { label: `Ukupan prihod (${periodLabels[analitikaPeriod].toLowerCase()})`, value: `${prihod.toLocaleString('sr-Latn-RS')} RSD` },
              { label: 'Rashodi / Materijal', value: `${ukupanRashod.toLocaleString('sr-Latn-RS')} RSD` },
              { label: 'Neto dobit', value: `${profit.toLocaleString('sr-Latn-RS')} RSD` },
              { label: 'Broj usluga / pacijenata', value: String(relevantTermini.length) },
            ].map((s) => (
              <div
                key={s.label}
                className="bg-[#111111] border border-white/[0.08] rounded-xl p-4 sm:p-5"
              >
                <div className="text-[11px] sm:text-xs font-medium text-[#f5f0e8]/55 mb-2 leading-snug">
                  {s.label}
                </div>
                <div className="text-lg sm:text-2xl font-semibold text-[#D4AF37] tabular-nums">
                  {s.value}
                </div>
              </div>
            ))}
          </div>

          <div className="bg-[#111111] border border-white/[0.08] rounded-xl p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-6">
              <div>
                <h2 className="text-base font-semibold text-[#f5f0e8]">
                  Analitika posjeta i prometa po danima
                </h2>
                <p className="text-xs text-[#f5f0e8]/50 mt-0.5">
                  {salon?.naziv || 'Moj Izlog'} · Pregled zakazanih termina u posljednjih 6 dana
                </p>
              </div>
              <span className="text-xs text-[#f5f0e8]/55 tabular-nums">
                Ukupno: {weeklyBarTotal} posjeta
              </span>
            </div>

            <div className="grid grid-cols-6 gap-3 sm:gap-5 items-end h-44 pt-4 border-b border-white/[0.08] pb-3">
              {weeklyBarDays.map((day) => {
                const pct = day.count === 0 ? 6 : Math.max(12, Math.round((day.count / weeklyBarMax) * 100))
                return (
                  <div key={day.key} className="flex flex-col items-center justify-end h-full gap-2">
                    <span className="text-xs font-mono text-[#D4AF37] tabular-nums">{day.count}</span>
                    <div className="w-full max-w-[44px] flex-1 flex items-end">
                      <div
                        className={`w-full rounded-t-md transition-all duration-300 ${
                          day.count > 0
                            ? 'bg-gradient-to-b from-[#D4AF37] to-[#8F7017]'
                            : 'bg-white/[0.06]'
                        }`}
                        style={{ height: `${pct}%` }}
                      />
                    </div>
                  </div>
                )
              })}
            </div>

            <div className="grid grid-cols-6 gap-3 sm:gap-5 pt-2.5 text-center">
              {weeklyBarDays.map((day) => (
                <div key={day.key} className="text-xs text-[#f5f0e8]/60 font-medium">
                  {day.label}
                </div>
              ))}
            </div>
          </div>
        </>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(180px,1fr))', gap: '12px' }}>
          <div style={{ ...cardStyle, textAlign: 'center' }}>
            <div style={{ fontSize: '11px', color: muted, marginBottom: '6px' }}>PRIHOD</div>
            <div style={{ fontSize: '24px', fontWeight: 600, color: '#4caf81' }}>
              {prihod.toLocaleString()} <span style={{ fontSize: '14px' }}>RSD</span>
            </div>
            <div style={{ fontSize: '11px', color: muted, marginTop: '4px' }}>{relevantTermini.length} potvrđenih termina</div>
          </div>
          <div style={{ ...cardStyle, textAlign: 'center' }}>
            <div style={{ fontSize: '11px', color: muted, marginBottom: '6px' }}>RASHOD</div>
            <div style={{ fontSize: '24px', fontWeight: 600, color: '#e07a7a' }}>
              {ukupanRashod.toLocaleString()} <span style={{ fontSize: '14px' }}>RSD</span>
            </div>
            <div style={{ fontSize: '11px', color: muted, marginTop: '4px' }}>{relevantRashodi.length} stavki</div>
          </div>
          <div style={{ ...cardStyle, textAlign: 'center' }}>
            <div style={{ fontSize: '11px', color: muted, marginBottom: '6px' }}>PROFIT</div>
            <div style={{ fontSize: '24px', fontWeight: 600, color: profit >= 0 ? gold : '#e07a7a' }}>
              {profit.toLocaleString()} <span style={{ fontSize: '14px' }}>RSD</span>
            </div>
            <div style={{ fontSize: '11px', color: muted, marginTop: '4px' }}>prihod − rashod</div>
          </div>
        </div>
      )}

      <div style={cardStyle}>
        <h3 style={{ fontSize: '15px', fontWeight: 500, color: text, marginBottom: '10px' }}>Preporuke i popusti</h3>
        <p style={{ fontSize: '12px', color: muted, lineHeight: 1.55, marginBottom: '14px' }}>
          Podijeli link ispod sa kolegama. Kada se <strong style={{ color: text }}>{PREPORUKE_ZA_POPUST}</strong> nova salona registruju preko tvog koda, godišnja pretplata je{' '}
          <strong style={{ color: gold }}>{GODISNJA_CIJENA_SA_REF_EUR} €</strong> umjesto {GODISNJA_CIJENA_EUR} €.
        </p>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '12px', alignItems: 'center', marginBottom: '12px' }}>
          <div style={{ fontSize: '20px', fontWeight: 600, color: gold, letterSpacing: '2px' }}>{salon?.referal_kod || '—'}</div>
          <button
            type="button"
            style={{ ...btnOutline, padding: '8px 14px', fontSize: '12px' }}
            disabled={!salon?.referal_kod}
            onClick={async () => {
              if (!salon?.referal_kod) return
              const url = `${getPublicSiteBase()}/registracija?ref=${encodeURIComponent(salon.referal_kod)}`
              try {
                await navigator.clipboard.writeText(url)
                setManualReferralUrl('')
                setReferalKopiran(true)
                window.setTimeout(() => setReferalKopiran(false), 2200)
              } catch {
                setManualReferralUrl(url)
              }
            }}
          >
            Kopiraj link za registraciju
          </button>
          {referalKopiran ? <span style={{ fontSize: '12px', color: '#4caf81' }}>Kopirano u clipboard</span> : null}
        </div>
        {manualReferralUrl ? (
          <div style={{ marginBottom: '12px', display: 'flex', flexDirection: 'column', gap: '6px' }}>
            <span style={{ fontSize: '11px', color: muted }}>Kopirajte link ručno:</span>
            <input
              type="text"
              readOnly
              value={manualReferralUrl}
              onFocus={(e) => e.currentTarget.select()}
              style={{ ...inputStyle, fontSize: '12px', padding: '8px 10px' }}
            />
          </div>
        ) : null}
        <div style={{ fontSize: '13px', color: text, marginBottom: '8px' }}>
          Preporučena salona: <strong>{preporuceneSalone.length}</strong> / {PREPORUKE_ZA_POPUST} · Trenutna godišnja cijena:{' '}
          <strong style={{ color: gold }}>{godisnjaCijenaZaBrojPreporuka(preporuceneSalone.length)} €</strong>
        </div>
        {preporuceneSalone.length > 0 ? (
          <ul style={{ margin: '10px 0 0', paddingLeft: '18px', fontSize: '12px', color: muted, lineHeight: 1.65 }}>
            {preporuceneSalone.map((p, idx) => (
              <li key={idx}>
                {p.naziv}
                {p.created_at ? (
                  <span style={{ color: 'rgba(245,240,232,.28)' }}>
                    {' '}
                    · {new Date(p.created_at).toLocaleDateString('sr-Latn-RS')}
                  </span>
                ) : null}
              </li>
            ))}
          </ul>
        ) : (
          <p style={{ fontSize: '12px', color: 'rgba(245,240,232,.28)', marginTop: '8px' }}>Još nema registrovanih salona preko tvog koda.</p>
        )}
      </div>

      <div style={cardStyle}>
        <h3 style={{ fontSize: '15px', fontWeight: 500, color: text, marginBottom: '6px' }}>Zaposleni — promet i usluge</h3>
        <p style={{ fontSize: '12px', color: muted, marginBottom: '14px' }}>
          Potvrđeni i završeni termini u periodu: broj termina, ukupan promet (RSD) i raspodjela po uslugama. Otvori „Detalji” za tabelu usluga.
        </p>
        {zaposleniAgregati.length === 0 ? (
          <p style={{ fontSize: '13px', color: muted }}>Nema termina u ovom periodu.</p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            {zaposleniAgregati.map((row) => {
              const otvoren = analitikaZaposleniDetaljKljuc === row.storageKljuc
              return (
                <div
                  key={row.storageKljuc}
                  style={{
                    border: `0.5px solid ${goldBorder}`,
                    borderRadius: '12px',
                    padding: '12px 14px',
                    background: 'rgba(255,255,255,.018)',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '12px', flexWrap: 'wrap' }}>
                    <div style={{ minWidth: 0, flex: '1 1 200px' }}>
                      <div style={{ fontSize: '14px', fontWeight: 500, color: text }}>{row.ime}</div>
                      <div style={{ fontSize: '12px', color: muted, marginTop: '4px' }}>
                        {row.brojTermina} {row.brojTermina === 1 ? 'termin' : 'termina'} ·{' '}
                        <span style={{ color: gold, fontWeight: 600 }}>{row.promet.toLocaleString('sr-Latn-RS')} RSD</span> prometa
                      </div>
                    </div>
                    <button
                      type="button"
                      style={{ ...btnOutline, padding: '8px 14px', fontSize: '12px', flexShrink: 0 }}
                      onClick={() =>
                        setAnalitikaZaposleniDetaljKljuc((prev) => (prev === row.storageKljuc ? null : row.storageKljuc))
                      }
                    >
                      {otvoren ? 'Sakrij detalje' : 'Detalji'}
                    </button>
                  </div>
                  <div style={{ height: '6px', background: 'rgba(255,255,255,.06)', borderRadius: '3px', overflow: 'hidden', marginTop: '10px' }}>
                    <div
                      style={{
                        height: '100%',
                        width: `${(row.promet / maxZPromet) * 100}%`,
                        background: `linear-gradient(90deg,${gold},#b8960c)`,
                        borderRadius: '3px',
                        transition: 'width .3s',
                      }}
                    />
                  </div>
                  {otvoren && row.poUsluzi.length > 0 ? (
                    <div style={{ marginTop: '14px', paddingTop: '12px', borderTop: `0.5px solid ${goldBorder}` }}>
                      <div style={{ fontSize: '11px', color: muted, marginBottom: '8px', letterSpacing: '0.04em' }}>USLUGE U PERIODU</div>
                      <div style={{ overflowX: 'auto', WebkitOverflowScrolling: 'touch' }}>
                        <table style={{ width: '100%', minWidth: '340px', borderCollapse: 'collapse', fontSize: '12px' }}>
                          <thead>
                            <tr style={{ color: muted, textAlign: 'left' }}>
                              <th style={{ padding: '6px 8px', fontWeight: 500 }}>Usluga</th>
                              <th style={{ padding: '6px 8px', fontWeight: 500, width: '72px' }}>Termina</th>
                              <th style={{ padding: '6px 8px', fontWeight: 500, width: '100px', textAlign: 'right' }}>Promet</th>
                            </tr>
                          </thead>
                          <tbody>
                            {row.poUsluzi.map((u, uidx) => (
                              <tr key={uidx} style={{ borderTop: '0.5px solid rgba(255,255,255,.06)' }}>
                                <td style={{ padding: '8px', color: text }}>{u.naziv}</td>
                                <td style={{ padding: '8px', color: muted }}>{u.broj}</td>
                                <td style={{ padding: '8px', textAlign: 'right', color: gold, fontWeight: 500, whiteSpace: 'nowrap' }}>{u.promet.toLocaleString('sr-Latn-RS')} RSD</td>
                              </tr>
                            ))}
                          </tbody>
                          <tfoot>
                            <tr style={{ borderTop: `0.5px solid ${goldBorder}` }}>
                              <td style={{ padding: '8px', fontWeight: 600, color: text }}>Ukupno</td>
                              <td style={{ padding: '8px', fontWeight: 600, color: text }}>{row.brojTermina}</td>
                              <td style={{ padding: '8px', textAlign: 'right', fontWeight: 600, color: gold, whiteSpace: 'nowrap' }}>{row.promet.toLocaleString('sr-Latn-RS')} RSD</td>
                            </tr>
                          </tfoot>
                        </table>
                      </div>
                    </div>
                  ) : null}
                  {otvoren && row.poUsluzi.length === 0 ? (
                    <p style={{ fontSize: '12px', color: muted, marginTop: '12px' }}>Nema povezanih usluga na terminima u ovom periodu.</p>
                  ) : null}
                </div>
              )
            })}
          </div>
        )}
      </div>

      <div style={cardStyle}>
        <h3 style={{ fontSize: '15px', fontWeight: 500, color: text, marginBottom: '6px' }}>Vjerni klijenti</h3>
        <p style={{ fontSize: '12px', color: muted, marginBottom: '14px' }}>
          Klijenti sa najviše prometa u izabranom periodu (grupa po nalogu ili telefonu + imenu). Dugme „Detalji” prikazuje sve termine i ukupnu potrošnju.
        </p>
        {verniLista.length === 0 ? (
          <p style={{ fontSize: '13px', color: muted }}>Nema podataka za ovaj period.</p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            {verniLista.map((v) => (
              <div
                key={v.kljuc}
                style={{
                  border: `0.5px solid ${goldBorder}`,
                  borderRadius: '12px',
                  padding: '12px 14px',
                  background: 'rgba(255,255,255,.018)',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '12px', flexWrap: 'wrap' }}>
                  <div style={{ minWidth: 0, flex: '1 1 200px' }}>
                    <div style={{ fontSize: '14px', fontWeight: 500, color: text }}>{v.ime}</div>
                    <div style={{ fontSize: '12px', color: muted, marginTop: '4px' }}>
                      {v.broj} {v.broj === 1 ? 'termin' : 'termina'} ·{' '}
                      <span style={{ color: gold, fontWeight: 600 }}>{v.promet.toLocaleString('sr-Latn-RS')} RSD</span>
                    </div>
                  </div>
                  <button
                    type="button"
                    style={{ ...btnGold, padding: '8px 14px', fontSize: '12px', flexShrink: 0 }}
                    onClick={() => setAnalitikaKlijentDetaljKljuc(v.kljuc)}
                  >
                    Detalji
                  </button>
                </div>
                <div style={{ height: '6px', background: 'rgba(255,255,255,.06)', borderRadius: '3px', overflow: 'hidden', marginTop: '10px' }}>
                  <div
                    style={{
                      height: '100%',
                      width: `${(v.promet / maxVerniPromet) * 100}%`,
                      background: `linear-gradient(90deg,#6b9e7d,${gold})`,
                      borderRadius: '3px',
                      transition: 'width .3s',
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div style={cardStyle}>
        <h3 style={{ fontSize: '15px', fontWeight: 500, color: text, marginBottom: '16px' }}>Prihod po usluzi</h3>
        {topUsluge.length === 0 ? (
          <p style={{ fontSize: '13px', color: muted }}>Nema potvrđenih termina sa uslugom u ovom periodu.</p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            {topUsluge.map((u, i) => (
              <div key={i}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '4px' }}>
                  <span style={{ fontSize: '13px', color: text }}>
                    {u.naziv} <span style={{ color: muted, fontSize: '11px' }}>({u.count}x)</span>
                  </span>
                  <span style={{ fontSize: '13px', color: gold, fontWeight: 500 }}>{u.prihod.toLocaleString()} RSD</span>
                </div>
                <div style={{ height: '6px', background: 'rgba(255,255,255,.06)', borderRadius: '3px', overflow: 'hidden' }}>
                  <div style={{ height: '100%', width: `${(u.prihod / maxPrihod) * 100}%`, background: `linear-gradient(90deg,${gold},#b8960c)`, borderRadius: '3px', transition: 'width .3s' }} />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div style={cardStyle}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px', flexWrap: 'wrap', marginBottom: '16px' }}>
          <h3 style={{ fontSize: '15px', fontWeight: 500, color: text }}>Rashodi</h3>
          <button
            type="button"
            style={{ ...btnGold, padding: '8px 14px', fontSize: '12px' }}
            onClick={() => {
              setShowNoviRashod(true)
              setRashodGreska('')
            }}
          >
            + Dodaj rashod
          </button>
        </div>

        {showNoviRashod && (
          <div style={{ background: 'rgba(255,255,255,.03)', border: `0.5px solid ${goldBorder}`, borderRadius: '12px', padding: '16px', marginBottom: '16px' }}>
            <h4 style={{ fontSize: '13px', fontWeight: 500, color: text, marginBottom: '12px' }}>Novi rashod</h4>
            {rashodGreska && (
              <div role="alert" style={{ background: 'rgba(220,50,50,.1)', border: '0.5px solid rgba(220,50,50,.3)', borderRadius: '10px', padding: '10px 12px', marginBottom: '12px', fontSize: '12px', color: '#ff6b6b' }}>
                {rashodGreska}
              </div>
            )}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(140px,1fr))', gap: '12px', marginBottom: '14px' }}>
              <div>
                <label style={labelStyle}>NAZIV</label>
                <input style={inputStyle} placeholder="Zakup prostora" value={noviRashod.naziv} onChange={(e) => setNoviRashod({ ...noviRashod, naziv: e.target.value })} />
              </div>
              <div>
                <label style={labelStyle}>IZNOS (RSD)</label>
                <input style={inputStyle} placeholder="25000" value={noviRashod.iznos} onChange={(e) => setNoviRashod({ ...noviRashod, iznos: e.target.value })} />
              </div>
              <div>
                <label style={labelStyle}>KATEGORIJA</label>
                <select style={inputStyle} value={noviRashod.kategorija} onChange={(e) => setNoviRashod({ ...noviRashod, kategorija: e.target.value })}>
                  {['Zakup', 'Plate', 'Materijal', 'Komunalije', 'Marketing', 'Oprema', 'Ostalo'].map((k) => (
                    <option key={k} value={k}>
                      {k}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label style={labelStyle}>DATUM</label>
                <input style={inputStyle} type="date" value={noviRashod.datum} onChange={(e) => setNoviRashod({ ...noviRashod, datum: e.target.value })} />
              </div>
              <div style={{ gridColumn: '1/-1' }}>
                <label style={labelStyle}>NAPOMENA (opciono)</label>
                <input style={inputStyle} placeholder="Npr. rata za maj" value={noviRashod.napomena} onChange={(e) => setNoviRashod({ ...noviRashod, napomena: e.target.value })} />
              </div>
            </div>
            <div style={{ display: 'flex', gap: '10px' }}>
              <button type="button" style={btnGold} onClick={() => void dodajRashod()}>
                Dodaj
              </button>
              <button
                type="button"
                style={btnOutline}
                onClick={() => {
                  setShowNoviRashod(false)
                  setRashodGreska('')
                }}
              >
                Odustani
              </button>
            </div>
          </div>
        )}

        {topKategorije.length > 0 && (
          <div style={{ marginBottom: '16px' }}>
            <div style={{ fontSize: '12px', color: muted, marginBottom: '10px' }}>Rashodi po kategoriji</div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {topKategorije.map(([kat, izn]) => (
                <div key={kat}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '4px' }}>
                    <span style={{ fontSize: '13px', color: text }}>{kat}</span>
                    <span style={{ fontSize: '13px', color: '#e07a7a', fontWeight: 500 }}>{izn.toLocaleString()} RSD</span>
                  </div>
                  <div style={{ height: '6px', background: 'rgba(255,255,255,.06)', borderRadius: '3px', overflow: 'hidden' }}>
                    <div style={{ height: '100%', width: `${(izn / maxRashod) * 100}%`, background: 'linear-gradient(90deg,#e07a7a,#c04040)', borderRadius: '3px', transition: 'width .3s' }} />
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {relevantRashodi.length === 0 ? (
          <p style={{ fontSize: '13px', color: muted }}>Nema rashoda za ovaj period. Dodajte prvi rashod iznad.</p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {relevantRashodi.slice(0, 20).map((r) => (
              <div
                key={r.id}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '12px',
                  padding: '12px',
                  border: `0.5px solid ${goldBorder}`,
                  borderRadius: '12px',
                  background: 'rgba(255,255,255,.018)',
                  flexWrap: 'wrap',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px', minWidth: 0, flex: '1 1 200px' }}>
                  <div style={{ width: '40px', height: '40px', background: 'rgba(220,80,80,.08)', borderRadius: '10px', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '16px', flexShrink: 0 }}>
                    💸
                  </div>
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontSize: '14px', fontWeight: 500, color: text }}>{r.naziv}</div>
                    <div style={{ fontSize: '11px', color: muted }}>
                      {r.kategorija} · {new Date(r.datum + 'T12:00:00').toLocaleDateString('sr-Latn-RS')}
                    </div>
                    {r.napomena && <div style={{ fontSize: '11px', color: 'rgba(245,240,232,.3)', marginTop: '2px' }}>{r.napomena}</div>}
                  </div>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <span style={{ fontSize: '15px', fontWeight: 600, color: '#e07a7a' }}>{Number(r.iznos).toLocaleString()} RSD</span>
                  <button type="button" style={btnOutline} onClick={() => void obrisiRashod(r.id)}>
                    Obriši
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {analitikaKlijentDetaljKljuc !== null ? (
        <div
          role="presentation"
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 2000,
            background: 'rgba(0,0,0,.72)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '14px',
          }}
          onClick={() => setAnalitikaKlijentDetaljKljuc(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="analitika-klijent-naslov"
            style={{
              width: '100%',
              maxWidth: '520px',
              maxHeight: 'min(85vh, 640px)',
              overflow: 'auto',
              background: '#111',
              border: `0.5px solid ${goldBorder}`,
              borderRadius: '16px',
              padding: '18px 16px',
              boxShadow: '0 24px 60px rgba(0,0,0,.55)',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '12px', marginBottom: '14px' }}>
              <div>
                <h3 id="analitika-klijent-naslov" style={{ fontSize: '17px', fontWeight: 600, color: text }}>
                  {klijentModalIme}
                </h3>
                {klijentModalTel ? <div style={{ fontSize: '12px', color: muted, marginTop: '4px' }}>Tel. {klijentModalTel}</div> : null}
              </div>
              <button type="button" style={{ ...btnOutline, padding: '8px 12px', fontSize: '12px' }} onClick={() => setAnalitikaKlijentDetaljKljuc(null)}>
                Zatvori
              </button>
            </div>
            <div
              style={{
                fontSize: '13px',
                color: text,
                marginBottom: '16px',
                padding: '12px 14px',
                borderRadius: '12px',
                background: goldFaint,
                border: `0.5px solid ${goldBorder}`,
              }}
            >
              U izabranom periodu: <strong style={{ color: gold }}>{klijentModalTermini.length}</strong>{' '}
              {klijentModalTermini.length === 1 ? 'termin' : 'termina'} · ukupno potrošeno{' '}
              <strong style={{ color: gold }}>{klijentModalUkupno.toLocaleString('sr-Latn-RS')} RSD</strong>
            </div>
            {klijentModalTermini.length === 0 ? (
              <p style={{ fontSize: '13px', color: muted }}>Nema termina za ovog klijenta u ovom periodu.</p>
            ) : (
              <div style={{ overflowX: 'auto', WebkitOverflowScrolling: 'touch' }}>
                <table style={{ width: '100%', minWidth: '380px', borderCollapse: 'collapse', fontSize: '12px' }}>
                  <thead>
                    <tr style={{ color: muted, textAlign: 'left' }}>
                      <th style={{ padding: '8px 6px', fontWeight: 500 }}>Datum i vrijeme</th>
                      <th style={{ padding: '8px 6px', fontWeight: 500 }}>Usluga</th>
                      <th style={{ padding: '8px 6px', fontWeight: 500, textAlign: 'right', width: '96px' }}>Iznos</th>
                      <th style={{ padding: '8px 6px', fontWeight: 500, width: '88px' }}>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {klijentModalTermini.map((t) => {
                      const c = prometTerminaUSalonu(t, uslugeMap)
                      const naz = t.usluge?.naziv || (t.usluga_id ? uslugeMap.get(t.usluga_id)?.naziv : null) || '—'
                      return (
                        <tr key={t.id} style={{ borderTop: '0.5px solid rgba(255,255,255,.08)' }}>
                          <td style={{ padding: '10px 6px', color: text, whiteSpace: 'nowrap' }}>
                            {formatDatumBelgrad(t.datum_vrijeme)} · {formatVremeBelgrad(t.datum_vrijeme)}
                          </td>
                          <td style={{ padding: '10px 6px', color: muted }}>{naz}</td>
                          <td style={{ padding: '10px 6px', textAlign: 'right', color: gold, fontWeight: 500, whiteSpace: 'nowrap' }}>{c.toLocaleString('sr-Latn-RS')} RSD</td>
                          <td style={{ padding: '10px 6px', color: muted }}>{t.status || '—'}</td>
                        </tr>
                      )
                    })}
                  </tbody>
                  <tfoot>
                    <tr style={{ borderTop: `0.5px solid ${goldBorder}` }}>
                      <td colSpan={2} style={{ padding: '10px 6px', fontWeight: 600, color: text }}>
                        Ukupno
                      </td>
                      <td style={{ padding: '10px 6px', textAlign: 'right', fontWeight: 600, color: gold, whiteSpace: 'nowrap' }}>
                        {klijentModalUkupno.toLocaleString('sr-Latn-RS')} RSD
                      </td>
                      <td />
                    </tr>
                  </tfoot>
                </table>
              </div>
            )}
          </div>
        </div>
      ) : null}
    </div>
  )
}
