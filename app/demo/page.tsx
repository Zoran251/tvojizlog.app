'use client'

import { Suspense, useState } from 'react'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import {
  LayoutDashboard,
  BarChart3,
  Users,
  PawPrint,
  ClipboardList,
  Scissors,
  Sparkles,
  Stethoscope,
  Package,
  Calendar,
  Star,
  ExternalLink,
  Gift,
  Plus,
  Copy,
  Check,
  AlertTriangle,
  ArrowRight,
  UserCheck,
  Menu,
  X,
  type LucideIcon,
} from 'lucide-react'
import { BrandLogo } from '@/components/brand-logo'

type DemoVertical = {
  id: string
  naziv: string
  kratkiNaziv: string
  salonNaziv: string
  grad: string
  tip: 'salon' | 'ljubimci' | 'veterinar'
  desc: string
  icon: LucideIcon
}

const DJELATNOSTI_DEMO: DemoVertical[] = [
  {
    id: 'frizer',
    naziv: 'Frizer & Barber',
    kratkiNaziv: 'Frizer & Barber',
    salonNaziv: 'Salon Elegance',
    grad: 'Banja Luka',
    tip: 'salon',
    desc: 'Moderan frizerski i barber salon sa upravljanjem terminima i formulama boja.',
    icon: Scissors,
  },
  {
    id: 'kozmetika',
    naziv: 'Kozmetika & Spa',
    kratkiNaziv: 'Kozmetika & Spa',
    salonNaziv: 'Aura Beauty',
    grad: 'Sarajevo',
    tip: 'salon',
    desc: 'Kozmetički salon i spa centar sa praćenjem tretmana, osoblja i paketa.',
    icon: Sparkles,
  },
  {
    id: 'grumer',
    naziv: 'Grumer za ljubimce',
    kratkiNaziv: 'Grumer',
    salonNaziv: 'Paw Spa',
    grad: 'Banja Luka',
    tip: 'ljubimci',
    desc: 'Salon za njegu kućnih ljubimaca sa kartonima, kilažom i napomenama o ponašanju.',
    icon: PawPrint,
  },
  {
    id: 'veterinar',
    naziv: 'Veterinarska stanica',
    kratkiNaziv: 'Veterinar',
    salonNaziv: 'VetCare Ambulanta',
    grad: 'Banja Luka',
    tip: 'veterinar',
    desc: 'Veterinarska ambulanta sa kartonima pacijenata, istorijom posjeta i vakcinama.',
    icon: Stethoscope,
  },
]

type TerminItem = {
  time: string
  client: string
  pet?: string
  service: string
  status: 'Potvrđen' | 'U toku' | 'Zakazano' | 'Na čekanju'
  note?: string
}

type NavItem = {
  id: string
  label: string
  icon: LucideIcon
}

function getStatusClass(status: TerminItem['status']): string {
  switch (status) {
    case 'Potvrđen':
      return 'text-emerald-400'
    case 'U toku':
      return 'text-[#D4AF37]'
    default:
      return 'text-[#f5f0e8]/65'
  }
}

function getInitials(name: string): string {
  const clean = name.replace(/Dr vet\.\s*/i, '').trim()
  const parts = clean.split(/\s+/).filter(Boolean)
  if (parts.length === 0) return 'TI'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase()
}

function DemoDashboardInner() {
  const searchParams = useSearchParams()
  const paramDjelatnost = searchParams.get('djelatnost')
  const validParam =
    paramDjelatnost && DJELATNOSTI_DEMO.some((d) => d.id === paramDjelatnost)
      ? paramDjelatnost
      : null

  const [djelatnostOverride, setDjelatnostOverride] = useState<string | null>(null)
  const djelatnost = djelatnostOverride ?? validParam ?? 'frizer'
  const [aktivan, setAktivan] = useState('pregled')
  const [statusFilter, setStatusFilter] = useState<'svi' | 'Potvrđen' | 'U toku' | 'Na čekanju'>('svi')
  const [toast, setToast] = useState('')
  const [toastShow, setToastShow] = useState(false)
  const [copiedLink, setCopiedLink] = useState(false)
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)

  function showToast(msg: string) {
    setToast(msg)
    setToastShow(true)
    window.setTimeout(() => setToastShow(false), 2500)
  }

  const currentSalon = DJELATNOSTI_DEMO.find((d) => d.id === djelatnost) || DJELATNOSTI_DEMO[0]
  const isVetOrGroomer = currentSalon.tip === 'veterinar' || currentSalon.tip === 'ljubimci'

  const navItems: NavItem[] = isVetOrGroomer
    ? [
        { id: 'pregled', label: 'Pregled', icon: LayoutDashboard },
        { id: 'analitika', label: 'Analitika', icon: BarChart3 },
        { id: 'kartoni', label: 'Kartoni ljubimaca', icon: PawPrint },
        { id: 'posjete', label: 'Evidencija posjeta', icon: ClipboardList },
        { id: 'usluge', label: 'Usluge i pregledi', icon: currentSalon.icon },
        { id: 'zaposleni', label: 'Veterinari i osoblje', icon: UserCheck },
        { id: 'lager', label: 'Lijekovi i vakcine', icon: Package },
        { id: 'termini', label: 'Zakazani termini', icon: Calendar },
        { id: 'recenzije', label: 'Recenzije', icon: Star },
        { id: 'stranica', label: 'Javni izlog', icon: ExternalLink },
        { id: 'lojalnost', label: 'Lojalnost', icon: Gift },
      ]
    : [
        { id: 'pregled', label: 'Pregled', icon: LayoutDashboard },
        { id: 'analitika', label: 'Analitika', icon: BarChart3 },
        { id: 'klijenti', label: 'Kartoni klijenata', icon: Users },
        { id: 'usluge', label: 'Usluge', icon: currentSalon.icon },
        { id: 'zaposleni', label: 'Zaposleni i smjene', icon: UserCheck },
        { id: 'lager', label: 'Lager i zalihe', icon: Package },
        { id: 'termini', label: 'Termini', icon: Calendar },
        { id: 'recenzije', label: 'Recenzije', icon: Star },
        { id: 'stranica', label: 'Javni izlog', icon: ExternalLink },
        { id: 'lojalnost', label: 'Lojalnost', icon: Gift },
      ]

  const activeNav = navItems.find((n) => n.id === aktivan) ?? navItems[0]

  const primaryMobileTabIds = isVetOrGroomer
    ? ['pregled', 'termini', 'kartoni', 'analitika']
    : ['pregled', 'termini', 'klijenti', 'analitika']
  const primaryMobileTabs = primaryMobileTabIds
    .map((id) => navItems.find((n) => n.id === id))
    .filter((n): n is NavItem => Boolean(n))
  const isOverflowTabActive = !primaryMobileTabIds.includes(aktivan)

  const renderContent = () => {
    switch (aktivan) {
      case 'pregled': {
        const statsList = isVetOrGroomer
          ? [
              { label: 'Pregleda danas', value: '7', meta: '2 termina u pripremi' },
              { label: 'Kartona ljubimaca', value: '412', meta: 'Aktivni kartoni' },
              { label: 'Vakcinacija ove sedmice', value: '18', meta: 'Evidencija po roku' },
              { label: 'Prosječna ocjena', value: '4.9', meta: 'Na osnovu 128 posjeta' },
            ]
          : [
              { label: 'Termini danas', value: '9', meta: '3 termina u prijepodnevu' },
              { label: 'Usluge salona', value: '14', meta: 'Aktivno u cjenovniku' },
              { label: 'Artikala u lageru', value: '37', meta: '1 artikal ispod minimuma' },
              { label: 'Aktivnih klijenata', value: '184', meta: 'Sačuvane formule i bilješke' },
            ]

        const terminiList: TerminItem[] = isVetOrGroomer
          ? [
              {
                time: '09:00',
                client: 'Marko P.',
                pet: 'Rex · Njemački ovčar, 32 kg',
                service: 'Godišnja vakcinacija',
                status: 'Potvrđen',
                note: 'Alergičan na penicilin',
              },
              {
                time: '10:30',
                client: 'Ivana S.',
                pet: 'Maza · Pudlica, 7 kg',
                service: 'Higijensko šišanje',
                status: 'U toku',
                note: 'Osjetljive šape pri sušenju',
              },
              {
                time: '12:00',
                client: 'Dejan M.',
                pet: 'Bobi · Mačka, 4.2 kg',
                service: 'Kontrola rane',
                status: 'Zakazano',
                note: 'Uredan prethodni nalaz',
              },
            ]
          : [
              {
                time: '09:30',
                client: 'Ana Marković',
                service: 'Žensko šišanje i feniranje',
                status: 'Potvrđen',
              },
              {
                time: '11:00',
                client: 'Mina Petrović',
                service: 'Bojenje izrastka (#6.1)',
                status: 'U toku',
              },
              {
                time: '13:15',
                client: 'Jovana Ilić',
                service: 'Manikir gel',
                status: 'Potvrđen',
              },
            ]

        return (
          <div className="space-y-5 sm:space-y-6">
            {/* 4-column flat KPI strip (2x2 on mobile, 4-col on desktop) */}
            <div className="grid grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-4">
              {statsList.map((s) => (
                <div
                  key={s.label}
                  className="bg-[#111111] border border-white/[0.08] rounded-xl p-4 sm:p-5 flex flex-col justify-between gap-2 sm:gap-3"
                >
                  <div className="text-[11px] sm:text-xs font-medium text-[#f5f0e8]/55 leading-snug">
                    {s.label}
                  </div>
                  <div className="text-2xl sm:text-3xl font-semibold tracking-tight text-[#f5f0e8] tabular-nums">
                    {s.value}
                  </div>
                  <div className="text-[11px] sm:text-xs text-[#D4AF37]/90 leading-snug">
                    {s.meta}
                  </div>
                </div>
              ))}
            </div>

            {/* Today's schedule: card rows on mobile (<md), table on md+ */}
            <div className="bg-[#111111] border border-white/[0.08] rounded-xl overflow-hidden">
              <div className="px-4 py-4 sm:px-6 border-b border-white/[0.08] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h2 className="text-base font-semibold text-[#f5f0e8]">
                    {isVetOrGroomer ? 'Današnji pacijenti i termini' : 'Današnji termini salona'}
                  </h2>
                  <p className="text-xs text-[#f5f0e8]/50 mt-0.5">
                    Pregled potvrđenih termina i napomena prije dolaska
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => showToast('Demo: Novi unos')}
                  className="w-full sm:w-auto min-h-[42px] sm:min-h-0 inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium border border-[#D4AF37]/35 text-[#D4AF37] hover:bg-[#D4AF37]/10 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                  Dodaj termin
                </button>
              </div>

              {/* Mobile compact list (<md) */}
              <div className="md:hidden divide-y divide-white/[0.06]">
                {terminiList.map((t) => (
                  <div key={t.time + t.client} className="p-4 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="font-mono text-xs font-semibold text-[#D4AF37] tabular-nums shrink-0">
                          {t.time}
                        </span>
                        <span className="text-sm font-semibold text-[#f5f0e8] truncate">
                          {t.client}
                        </span>
                      </div>
                      <span className={`text-xs font-medium shrink-0 ${getStatusClass(t.status)}`}>
                        {t.status}
                      </span>
                    </div>
                    {t.pet && (
                      <div className="text-xs text-[#f5f0e8]/55">{t.pet}</div>
                    )}
                    <div className="text-xs text-[#f5f0e8]/80">{t.service}</div>
                    {t.note && (
                      <div className="inline-flex items-center gap-1.5 text-xs text-red-400 pt-0.5">
                        <AlertTriangle className="w-3 h-3 shrink-0" aria-hidden="true" />
                        <span>{t.note}</span>
                      </div>
                    )}
                  </div>
                ))}
              </div>

              {/* Desktop table (md+) */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-white/[0.08] text-[11px] uppercase tracking-wider text-[#f5f0e8]/45">
                      <th className="py-3 px-5 sm:px-6 font-medium">Vrijeme</th>
                      <th className="py-3 px-4 font-medium">
                        {isVetOrGroomer ? 'Vlasnik / Pacijent' : 'Klijent'}
                      </th>
                      <th className="py-3 px-4 font-medium">Usluga i napomena</th>
                      <th className="py-3 px-5 sm:px-6 font-medium text-right">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.06] text-sm">
                    {terminiList.map((t) => (
                      <tr key={t.time + t.client} className="hover:bg-white/[0.02] transition-colors">
                        <td className="py-3.5 px-5 sm:px-6 font-mono text-xs text-[#D4AF37] tabular-nums whitespace-nowrap">
                          {t.time}
                        </td>
                        <td className="py-3.5 px-4">
                          <div className="font-medium text-[#f5f0e8]">{t.client}</div>
                          {t.pet && (
                            <div className="text-xs text-[#f5f0e8]/55 mt-0.5">{t.pet}</div>
                          )}
                        </td>
                        <td className="py-3.5 px-4">
                          <div className="text-[#f5f0e8]/85">{t.service}</div>
                          {t.note && (
                            <div className="inline-flex items-center gap-1.5 text-xs text-red-400 mt-0.5">
                              <AlertTriangle className="w-3 h-3 shrink-0" aria-hidden="true" />
                              <span>{t.note}</span>
                            </div>
                          )}
                        </td>
                        <td className="py-3.5 px-5 sm:px-6 text-right whitespace-nowrap">
                          <span className={`text-xs font-medium ${getStatusClass(t.status)}`}>
                            {t.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )
      }

      case 'analitika': {
        const weeklyData = [
          { d: 'Pon', v: 19 },
          { d: 'Uto', v: 26 },
          { d: 'Sri', v: 22 },
          { d: 'Čet', v: 31 },
          { d: 'Pet', v: 35 },
          { d: 'Sub', v: 28 },
        ]
        const maxVal = 40

        return (
          <div className="space-y-5 sm:space-y-6">
            <div className="grid grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-4">
              {[
                { label: 'Ukupan prihod (30 dana)', value: isVetOrGroomer ? '492.000 RSD' : '346.500 RSD' },
                { label: 'Rashodi / Materijal', value: isVetOrGroomer ? '145.000 RSD' : '89.200 RSD' },
                { label: 'Neto dobit', value: isVetOrGroomer ? '347.000 RSD' : '257.300 RSD' },
                { label: 'Broj usluga / pacijenata', value: isVetOrGroomer ? '124' : '98' },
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
                    {currentSalon.salonNaziv} · Sedmični pregled realizovanih termina
                  </p>
                </div>
                <span className="text-xs text-[#f5f0e8]/55 tabular-nums">Ukupno: 161 posjeta</span>
              </div>

              <div className="grid grid-cols-6 gap-3 sm:gap-5 items-end h-44 pt-4 border-b border-white/[0.08] pb-3">
                {weeklyData.map((day) => {
                  const pct = Math.round((day.v / maxVal) * 100)
                  return (
                    <div key={day.d} className="flex flex-col items-center justify-end h-full gap-2">
                      <span className="text-xs font-mono text-[#D4AF37] tabular-nums">{day.v}</span>
                      <div className="w-full max-w-[44px] flex-1 flex items-end">
                        <div
                          className="w-full rounded-t-md bg-gradient-to-b from-[#D4AF37] to-[#8F7017] transition-all duration-300"
                          style={{ height: `${pct}%` }}
                        />
                      </div>
                    </div>
                  )
                })}
              </div>

              <div className="grid grid-cols-6 gap-3 sm:gap-5 pt-2.5 text-center">
                {weeklyData.map((day) => (
                  <div key={day.d} className="text-xs text-[#f5f0e8]/60 font-medium">
                    {day.d}
                  </div>
                ))}
              </div>
            </div>
          </div>
        )
      }

      case 'kartoni':
        return (
          <div className="bg-[#111111] border border-white/[0.08] rounded-xl overflow-hidden">
            <div className="px-4 py-4 sm:px-6 border-b border-white/[0.08] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-[#f5f0e8]">
                  Kartoni kućnih ljubimaca i pacijenata
                </h2>
                <p className="text-xs text-[#f5f0e8]/55 mt-0.5 max-w-2xl">
                  Specijalizovani karton za veterinare i grumere: vrsta, rasa, kilaža, alergije, ponašanje i potpisane saglasnosti vlasnika.
                </p>
              </div>
              <button
                type="button"
                onClick={() => showToast('Demo: Dodavanje novog kartona ljubimca')}
                className="w-full sm:w-auto min-h-[42px] sm:min-h-0 inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-[#D4AF37] hover:bg-[#E8C95A] text-[#080808] transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                Novi karton
              </button>
            </div>

            <div className="divide-y divide-white/[0.06]">
              {[
                {
                  name: 'Rex',
                  species: 'Pas · Njemački ovčar',
                  weight: '32.5 kg',
                  owner: 'Marko Petrović',
                  allergies: 'Alergičan na penicilin. Miran pri pregledu.',
                  consent: 'Saglasnost potpisana (v. 1.2)',
                },
                {
                  name: 'Maza',
                  species: 'Pas · Pudlica',
                  weight: '7.2 kg',
                  owner: 'Ivana Savić',
                  allergies: 'Nema poznatih alergija. Osjetljive šape.',
                  consent: 'Saglasnost potpisana (v. 1.2)',
                },
                {
                  name: 'Bobi',
                  species: 'Mačka · Domaća kratkodlaka',
                  weight: '4.1 kg',
                  owner: 'Dejan Marković',
                  allergies: 'Malo uplašen u ambulanti.',
                  consent: 'Saglasnost potpisana (v. 1.2)',
                },
              ].map((p) => (
                <div
                  key={p.name}
                  className="px-5 py-4 sm:px-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-white/[0.02] transition-colors"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-baseline gap-2">
                      <span className="text-base font-semibold text-[#D4AF37]">{p.name}</span>
                      <span className="text-xs text-[#f5f0e8]/55 tabular-nums">
                        {p.species} · {p.weight}
                      </span>
                    </div>
                    <div className="text-sm text-[#f5f0e8]/85">
                      Vlasnik: <span className="font-medium text-[#f5f0e8]">{p.owner}</span>
                    </div>
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs pt-0.5">
                      <span className="inline-flex items-center gap-1.5 text-red-400">
                        <AlertTriangle className="w-3 h-3 shrink-0" aria-hidden="true" />
                        {p.allergies}
                      </span>
                      <span className="text-emerald-400">{p.consent}</span>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:flex items-center gap-2 shrink-0 w-full sm:w-auto">
                    <button
                      type="button"
                      onClick={() => showToast(`Izvoz kartona za ${p.name}`)}
                      className="min-h-[40px] sm:min-h-0 px-3 py-1.5 rounded-lg text-xs font-medium border border-white/[0.14] text-[#f5f0e8]/75 hover:border-[#D4AF37]/50 hover:text-[#f5f0e8] transition-colors cursor-pointer whitespace-nowrap"
                    >
                      Izvoz JSON
                    </button>
                    <button
                      type="button"
                      onClick={() => showToast(`Otvaram istoriju posjeta za ${p.name}`)}
                      className="min-h-[40px] sm:min-h-0 px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#D4AF37] hover:bg-[#E8C95A] text-[#080808] transition-colors cursor-pointer whitespace-nowrap"
                    >
                      Istorija posjeta
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )

      case 'posjete':
        return (
          <div className="bg-[#111111] border border-white/[0.08] rounded-xl overflow-hidden">
            <div className="px-4 py-4 sm:px-6 border-b border-white/[0.08] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-[#f5f0e8]">
                  Evidencija posjeta i medicinski nalazi
                </h2>
                <p className="text-xs text-[#f5f0e8]/55 mt-0.5">
                  Unos urađenog zahvata, kliničkog nalaza, terapije i datuma sljedeće kontrole
                </p>
              </div>
              <button
                type="button"
                onClick={() => showToast('Demo: Unos nove posjete')}
                className="w-full sm:w-auto min-h-[42px] sm:min-h-0 inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-[#D4AF37] hover:bg-[#E8C95A] text-[#080808] transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                Nova posjeta / Nalaz
              </button>
            </div>

            <div className="divide-y divide-white/[0.06]">
              {[
                {
                  pet: 'Rex',
                  date: '12.12.2026.',
                  summary: 'Godišnja vakcinacija protiv bjesnila i zaraznih bolesti',
                  findings: 'Uredan nalaz, temperatura normalna, limfni čvorovi mirni.',
                  recommendation: 'Ponoviti za 12 mjeseci.',
                  nextCheck: '12.12.2027.',
                },
                {
                  pet: 'Maza',
                  date: '10.12.2026.',
                  summary: 'Higijensko šišanje i čišćenje ušiju',
                  findings: 'Blaga upala desnog uha.',
                  recommendation: 'Kapi Oti-Free 5 dana 2x dnevno.',
                  nextCheck: '17.12.2026.',
                },
              ].map((v) => (
                <div key={v.pet + v.date} className="px-5 py-5 sm:px-6 space-y-2">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <div className="text-sm font-semibold text-[#D4AF37]">
                      {v.pet} — <span className="text-[#f5f0e8]">{v.summary}</span>
                    </div>
                    <span className="text-xs font-mono text-[#f5f0e8]/50 tabular-nums">{v.date}</span>
                  </div>
                  <p className="text-sm text-[#f5f0e8]/75 m-0">
                    <span className="text-[#f5f0e8]/50">Nalaz:</span> {v.findings}
                  </p>
                  <p className="text-sm text-[#f5f0e8]/75 m-0">
                    <span className="text-[#f5f0e8]/50">Preporuka:</span> {v.recommendation}
                  </p>
                  {v.nextCheck && (
                    <div className="text-xs font-medium text-emerald-400 tabular-nums pt-1">
                      Sljedeća kontrola: {v.nextCheck}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )

      case 'klijenti':
        return (
          <div className="bg-[#111111] border border-white/[0.08] rounded-xl overflow-hidden">
            <div className="px-4 py-4 sm:px-6 border-b border-white/[0.08] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-[#f5f0e8]">
                  Kartoni klijenata i formule boja
                </h2>
                <p className="text-xs text-[#f5f0e8]/55 mt-0.5">
                  Sačuvani recepti boja, napomene o vlasištu i preporučeni interval dolazaka
                </p>
              </div>
              <button
                type="button"
                onClick={() => showToast('Demo: Dodavanje klijenta')}
                className="w-full sm:w-auto min-h-[42px] sm:min-h-0 inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-[#D4AF37] hover:bg-[#E8C95A] text-[#080808] transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                Novi klijent
              </button>
            </div>

            <div className="divide-y divide-white/[0.06]">
              {[
                {
                  name: 'Ana Marković',
                  phone: '062/111-222',
                  formula: 'Farba #6.1 + Hidrogen 6% (vrijeme: 35 min)',
                  notes: 'Osjetljivo vlasište, preferira tople tonove',
                },
                {
                  name: 'Mina Petrović',
                  phone: '063/333-444',
                  formula: 'Balayage kestenjasti tonovi',
                  notes: 'Dolazi u prosjeku svakih 6 sedmica',
                },
              ].map((c) => (
                <div key={c.name} className="px-5 py-4 sm:px-6 flex items-start gap-3.5 hover:bg-white/[0.02] transition-colors">
                  <div className="w-9 h-9 rounded-lg bg-[#1A1A1A] border border-white/[0.08] flex items-center justify-center text-xs font-semibold text-[#D4AF37] shrink-0">
                    {getInitials(c.name)}
                  </div>
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-baseline gap-2">
                      <span className="text-sm font-semibold text-[#f5f0e8]">{c.name}</span>
                      <span className="text-xs font-mono text-[#f5f0e8]/50 tabular-nums">{c.phone}</span>
                    </div>
                    <div className="text-xs sm:text-sm text-[#D4AF37]/90">
                      <span className="text-[#f5f0e8]/55">Formula: </span>
                      {c.formula}
                    </div>
                    <div className="text-xs text-[#f5f0e8]/55">{c.notes}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )

      case 'usluge': {
        const uslugeList = isVetOrGroomer
          ? [
              { name: 'Godišnji sistematski pregled', price: '3.500 RSD', dur: '30 min' },
              { name: 'Vakcinacija protiv bjesnila', price: '3.000 RSD', dur: '20 min' },
              { name: 'Kupanje i higijensko šišanje', price: '4.200 RSD', dur: '60 min' },
              { name: 'Ultrazvučna dijagnostika', price: '5.500 RSD', dur: '45 min' },
            ]
          : [
              { name: 'Žensko šišanje i stilizovanje', price: '2.200 RSD', dur: '45 min' },
              { name: 'Feniranje', price: '1.500 RSD', dur: '30 min' },
              { name: 'Bojenje izrastka', price: '4.500 RSD', dur: '60 min' },
              { name: 'Manikir gel', price: '2.800 RSD', dur: '45 min' },
            ]

        return (
          <div className="bg-[#111111] border border-white/[0.08] rounded-xl overflow-hidden">
            <div className="px-4 py-4 sm:px-6 border-b border-white/[0.08] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-[#f5f0e8]">Usluge i cjenovnik</h2>
                <p className="text-xs text-[#f5f0e8]/55 mt-0.5">
                  Automatski sinhronizovano sa vašim javnim izlogom za zakazivanje
                </p>
              </div>
              <button
                type="button"
                onClick={() => showToast('Demo: Dodavanje usluge')}
                className="w-full sm:w-auto min-h-[42px] sm:min-h-0 inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-[#D4AF37] hover:bg-[#E8C95A] text-[#080808] transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                Dodaj uslugu
              </button>
            </div>

            {/* Mobile list (<md) */}
            <div className="md:hidden divide-y divide-white/[0.06]">
              {uslugeList.map((u) => (
                <div key={u.name} className="p-4 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-[#f5f0e8]">{u.name}</div>
                    <div className="text-xs text-[#f5f0e8]/55 tabular-nums mt-0.5">{u.dur}</div>
                  </div>
                  <div className="text-sm font-semibold text-[#D4AF37] tabular-nums shrink-0">
                    {u.price}
                  </div>
                </div>
              ))}
            </div>

            {/* Desktop table (md+) */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-white/[0.08] text-[11px] uppercase tracking-wider text-[#f5f0e8]/45">
                    <th className="py-3 px-5 sm:px-6 font-medium">Naziv usluge</th>
                    <th className="py-3 px-4 font-medium text-right">Trajanje</th>
                    <th className="py-3 px-5 sm:px-6 font-medium text-right">Cijena</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06] text-sm">
                  {uslugeList.map((u) => (
                    <tr key={u.name} className="hover:bg-white/[0.02] transition-colors">
                      <td className="py-3.5 px-5 sm:px-6 font-medium text-[#f5f0e8]">{u.name}</td>
                      <td className="py-3.5 px-4 text-right text-xs text-[#f5f0e8]/55 tabular-nums whitespace-nowrap">
                        {u.dur}
                      </td>
                      <td className="py-3.5 px-5 sm:px-6 text-right font-semibold text-[#D4AF37] tabular-nums whitespace-nowrap">
                        {u.price}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )
      }

      case 'zaposleni':
        return (
          <div className="bg-[#111111] border border-white/[0.08] rounded-xl overflow-hidden">
            <div className="px-4 py-4 sm:px-6 border-b border-white/[0.08] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-[#f5f0e8]">
                  {isVetOrGroomer ? 'Veterinari i osoblje' : 'Zaposleni i radne smjene'}
                </h2>
                <p className="text-xs text-[#f5f0e8]/55 mt-0.5">
                  Raspored smjena i dnevnih pauza utiče direktno na slobodne online termine
                </p>
              </div>
              <button
                type="button"
                onClick={() => showToast('Demo: Dodavanje zaposlenog')}
                className="w-full sm:w-auto min-h-[42px] sm:min-h-0 inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-[#D4AF37] hover:bg-[#E8C95A] text-[#080808] transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                Dodaj zaposlenog
              </button>
            </div>

            <div className="divide-y divide-white/[0.06]">
              {[
                {
                  name: isVetOrGroomer ? 'Dr vet. Aleksandar Ilić' : 'Marija Petrović',
                  role: isVetOrGroomer ? 'Specijalista hirurgije' : 'Master frizer',
                  schedule: 'Smjena: 08:00–16:00 · Pauza: 12:00–12:30',
                },
                {
                  name: isVetOrGroomer ? 'Dr vet. Jelena Novaković' : 'Jelena Nikolić',
                  role: isVetOrGroomer ? 'Veterinarski tehničar' : 'Stilista',
                  schedule: 'Smjena: 12:00–20:00 · Pauza: 16:00–16:30',
                },
              ].map((z) => (
                <div key={z.name} className="px-5 py-4 sm:px-6 flex items-center gap-3.5 hover:bg-white/[0.02] transition-colors">
                  <div className="w-10 h-10 rounded-lg bg-[#D4AF37]/10 border border-[#D4AF37]/25 flex items-center justify-center text-xs font-semibold text-[#D4AF37] shrink-0">
                    {getInitials(z.name)}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-semibold text-[#f5f0e8]">{z.name}</div>
                    <div className="text-xs text-[#f5f0e8]/55">{z.role}</div>
                    <div className="text-xs text-[#D4AF37] mt-1 tabular-nums">{z.schedule}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )

      case 'lager': {
        const lagerList = isVetOrGroomer
          ? [
              { name: 'Vakcine protiv bjesnila (Nobivac)', amount: '32 doze', min: '10 doza', low: false },
              { name: 'Sterilne gaze i konci', amount: '12 pak', min: '5 pak', low: false },
              { name: 'Lidokain sprej 10%', amount: '1 bočica', min: '3 bočice', low: true },
            ]
          : [
              { name: 'Farba #6.1', amount: '8 kom', min: '4 kom', low: false },
              { name: 'Hidrogen 6%', amount: '1.2 L', min: '1 L', low: false },
              { name: 'Maska za kosu keratin', amount: '180 ml', min: '200 ml', low: true },
            ]

        return (
          <div className="bg-[#111111] border border-white/[0.08] rounded-xl overflow-hidden">
            <div className="px-4 py-4 sm:px-6 border-b border-white/[0.08] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-[#f5f0e8]">
                  {isVetOrGroomer ? 'Lijekovi, vakcine i potrošni materijal' : 'Lager boja, šampona i preparata'}
                </h2>
                <p className="text-xs text-[#f5f0e8]/55 mt-0.5">
                  Automatsko praćenje stanja i upozorenje kad količina padne ispod minimuma
                </p>
              </div>
              <button
                type="button"
                onClick={() => showToast('Demo: Dodavanje artikla')}
                className="w-full sm:w-auto min-h-[42px] sm:min-h-0 inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-[#D4AF37] hover:bg-[#E8C95A] text-[#080808] transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                Dodaj artikal
              </button>
            </div>

            {/* Mobile list (<md) */}
            <div className="md:hidden divide-y divide-white/[0.06]">
              {lagerList.map((a) => (
                <div key={a.name} className="p-4 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-[#f5f0e8]">{a.name}</div>
                    <div className="text-xs text-[#f5f0e8]/55 tabular-nums mt-0.5">
                      Min. zaliha: {a.min}
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-sm font-semibold text-[#f5f0e8] tabular-nums">{a.amount}</div>
                    <div className={`text-xs font-medium mt-0.5 ${a.low ? 'text-red-400' : 'text-emerald-400'}`}>
                      {a.low ? 'Niska zaliha' : 'Uredno'}
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Desktop table (md+) */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-white/[0.08] text-[11px] uppercase tracking-wider text-[#f5f0e8]/45">
                    <th className="py-3 px-5 sm:px-6 font-medium">Artikal</th>
                    <th className="py-3 px-4 font-medium text-right">Min. zaliha</th>
                    <th className="py-3 px-4 font-medium text-right">Stanje</th>
                    <th className="py-3 px-5 sm:px-6 font-medium text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06] text-sm">
                  {lagerList.map((a) => (
                    <tr key={a.name} className="hover:bg-white/[0.02] transition-colors">
                      <td className="py-3.5 px-5 sm:px-6 font-medium text-[#f5f0e8]">{a.name}</td>
                      <td className="py-3.5 px-4 text-right text-xs text-[#f5f0e8]/55 tabular-nums whitespace-nowrap">
                        {a.min}
                      </td>
                      <td className="py-3.5 px-4 text-right font-semibold tabular-nums whitespace-nowrap text-[#f5f0e8]">
                        {a.amount}
                      </td>
                      <td className="py-3.5 px-5 sm:px-6 text-right text-xs font-medium whitespace-nowrap">
                        {a.low ? (
                          <span className="text-red-400">Niska zaliha</span>
                        ) : (
                          <span className="text-emerald-400">Uredno</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )
      }

      case 'termini': {
        const allTermini: TerminItem[] = [
          {
            time: '09:00',
            client: 'Marko Petrović',
            service: isVetOrGroomer ? 'Godišnji pregled (Rex)' : 'Šišanje',
            status: 'Potvrđen',
          },
          {
            time: '10:30',
            client: 'Ivana Savić',
            service: isVetOrGroomer ? 'Vakcinacija (Maza)' : 'Feniranje',
            status: 'U toku',
          },
          {
            time: '12:00',
            client: 'Dejan Marković',
            service: isVetOrGroomer ? 'Kontrola rane (Bobi)' : 'Bojenje izrastka',
            status: 'Na čekanju',
          },
        ]

        const filtered =
          statusFilter === 'svi' ? allTermini : allTermini.filter((t) => t.status === statusFilter)

        return (
          <div className="bg-[#111111] border border-white/[0.08] rounded-xl overflow-hidden">
            <div className="px-4 py-4 sm:px-6 border-b border-white/[0.08] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-[#f5f0e8]">Kalendar i raspored termina</h2>
                <p className="text-xs text-[#f5f0e8]/55 mt-0.5">
                  Pregled svih zakazanih termina sa filterom po statusu
                </p>
              </div>

              <div className="grid grid-cols-4 sm:inline-flex items-center gap-1 p-1 rounded-lg bg-[#080808] border border-white/[0.08] w-full sm:w-auto">
                {(['svi', 'Potvrđen', 'U toku', 'Na čekanju'] as const).map((status) => (
                  <button
                    key={status}
                    type="button"
                    onClick={() => setStatusFilter(status)}
                    className={`min-h-[36px] sm:min-h-0 px-2 sm:px-2.5 py-1 rounded-md text-[11px] sm:text-xs font-medium transition-colors cursor-pointer whitespace-nowrap truncate ${
                      statusFilter === status
                        ? 'bg-[#D4AF37] text-[#080808]'
                        : 'text-[#f5f0e8]/65 hover:text-[#f5f0e8]'
                    }`}
                  >
                    {status === 'svi' ? 'Svi' : status}
                  </button>
                ))}
              </div>
            </div>

            {/* Mobile list (<md) */}
            <div className="md:hidden divide-y divide-white/[0.06]">
              {filtered.map((t) => (
                <div key={t.time + t.client} className="p-4 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-semibold text-[#D4AF37] tabular-nums">
                        {t.time}
                      </span>
                      <span className="text-sm font-medium text-[#f5f0e8] truncate">{t.client}</span>
                    </div>
                    <div className="text-xs text-[#f5f0e8]/65 mt-0.5 truncate">{t.service}</div>
                  </div>
                  <span className={`text-xs font-medium shrink-0 ${getStatusClass(t.status)}`}>
                    {t.status}
                  </span>
                </div>
              ))}
            </div>

            {/* Desktop table (md+) */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-white/[0.08] text-[11px] uppercase tracking-wider text-[#f5f0e8]/45">
                    <th className="py-3 px-5 sm:px-6 font-medium">Vrijeme</th>
                    <th className="py-3 px-4 font-medium">Klijent</th>
                    <th className="py-3 px-4 font-medium">Usluga</th>
                    <th className="py-3 px-5 sm:px-6 font-medium text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06] text-sm">
                  {filtered.map((t) => (
                    <tr key={t.time + t.client} className="hover:bg-white/[0.02] transition-colors">
                      <td className="py-3.5 px-5 sm:px-6 font-mono text-xs text-[#D4AF37] tabular-nums whitespace-nowrap">
                        {t.time}
                      </td>
                      <td className="py-3.5 px-4 font-medium text-[#f5f0e8]">{t.client}</td>
                      <td className="py-3.5 px-4 text-[#f5f0e8]/75">{t.service}</td>
                      <td className="py-3.5 px-5 sm:px-6 text-right text-xs font-medium whitespace-nowrap">
                        <span className={getStatusClass(t.status)}>{t.status}</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )
      }

      case 'recenzije':
        return (
          <div className="bg-[#111111] border border-white/[0.08] rounded-xl overflow-hidden">
            <div className="px-5 py-4 sm:px-6 border-b border-white/[0.08] flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-[#f5f0e8]">Recenzije i utisci klijenata</h2>
                <p className="text-xs text-[#f5f0e8]/55 mt-0.5">
                  Verifikovane ocjene klijenata koji su završili zakazani termin
                </p>
              </div>
              <div className="text-sm font-semibold text-[#D4AF37] tabular-nums">
                4.9 / 5.0 prosjek
              </div>
            </div>

            <div className="divide-y divide-white/[0.06]">
              {[
                {
                  name: 'Ana M.',
                  rating: 5,
                  date: 'Prije 2 dana',
                  comment: 'Izuzetno stručno osoblje, sve pohvale za pristupačnost i brzinu.',
                },
                {
                  name: 'Stefan K.',
                  rating: 5,
                  date: 'Prije 5 dana',
                  comment: 'Online zakazivanje štedi mnogo vremena, odmah vidiš slobodne sate.',
                },
              ].map((r) => (
                <div key={r.name} className="px-5 py-4 sm:px-6 space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <span className="text-sm font-semibold text-[#f5f0e8]">{r.name}</span>
                      <span className="text-xs font-medium text-[#D4AF37] tabular-nums">
                        {r.rating}.0 / 5
                      </span>
                    </div>
                    <span className="text-xs text-[#f5f0e8]/45">{r.date}</span>
                  </div>
                  <p className="text-sm text-[#f5f0e8]/75 m-0 leading-relaxed">{r.comment}</p>
                </div>
              ))}
            </div>
          </div>
        )

      case 'stranica': {
        const publicDemoUrl =
          typeof window !== 'undefined'
            ? `${window.location.origin}/${currentSalon.id}-demo`
            : `https://www.tvojizlog.app/${currentSalon.id}-demo`

        return (
          <div className="bg-[#111111] border border-white/[0.08] rounded-xl p-5 sm:p-6 space-y-5">
            <div>
              <h2 className="text-base font-semibold text-[#f5f0e8]">Javni izlog stranica</h2>
              <p className="text-xs sm:text-sm text-[#f5f0e8]/60 mt-1">
                Jedinstveni link koji vaši klijenti koriste za online zakazivanje termina i pregled cjenovnika bez preuzimanja aplikacije.
              </p>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 py-3.5 px-4 rounded-lg bg-[#080808] border border-white/[0.08]">
              <div className="min-w-0">
                <div className="text-[11px] uppercase tracking-wider text-[#f5f0e8]/45 mb-0.5">
                  Javni link izloga
                </div>
                <div className="text-sm font-mono text-[#D4AF37] truncate">{publicDemoUrl}</div>
              </div>
              <button
                type="button"
                onClick={() => {
                  void navigator.clipboard?.writeText(publicDemoUrl)
                  setCopiedLink(true)
                  showToast('Link kopiran u međuspremnik')
                  window.setTimeout(() => setCopiedLink(false), 2000)
                }}
                className="w-full sm:w-auto min-h-[42px] sm:min-h-0 inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-[#D4AF37] hover:bg-[#E8C95A] text-[#080808] transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                {copiedLink ? (
                  <>
                    <Check className="w-3.5 h-3.5" aria-hidden="true" />
                    Kopirano
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                    Kopiraj link
                  </>
                )}
              </button>
            </div>
          </div>
        )
      }

      case 'lojalnost':
        return (
          <div className="bg-[#111111] border border-white/[0.08] rounded-xl p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-semibold text-[#f5f0e8]">Program lojalnosti</h2>
              <span className="text-xs font-medium text-emerald-400">Aktivan</span>
            </div>
            <p className="text-sm text-[#f5f0e8]/75 leading-relaxed m-0">
              {isVetOrGroomer ? (
                <>
                  Automatsko nagrađivanje redovnih vlasnika ljubimaca: svaki{' '}
                  <strong className="text-[#f5f0e8]">5. dolazak</strong> (kupanje, šišanje ili preventivni pregled) donosi popust od{' '}
                  <strong className="text-[#D4AF37] tabular-nums">15%</strong>. Brojač važi isključivo za posjete u {currentSalon.salonNaziv}.
                </>
              ) : (
                <>
                  Automatsko nagrađivanje stalnih klijenata: svaki{' '}
                  <strong className="text-[#f5f0e8]">5. dolazak</strong> donosi popust od{' '}
                  <strong className="text-[#D4AF37] tabular-nums">15%</strong> na odabranu uslugu. Brojač važi isključivo za posjete u {currentSalon.salonNaziv}.
                </>
              )}
            </p>
            <div className="pt-3 border-t border-white/[0.08] grid grid-cols-3 gap-3 sm:gap-4 text-xs">
              <div>
                <div className="text-[#f5f0e8]/45 mb-1">Prag za nagradu</div>
                <div className="text-sm font-semibold text-[#f5f0e8] tabular-nums">5 posjeta</div>
              </div>
              <div>
                <div className="text-[#f5f0e8]/45 mb-1">Popust</div>
                <div className="text-sm font-semibold text-[#D4AF37] tabular-nums">15%</div>
              </div>
              <div>
                <div className="text-[#f5f0e8]/45 mb-1">
                  {isVetOrGroomer ? 'Vlasnika' : 'Klijenata'}
                </div>
                <div className="text-sm font-semibold text-[#f5f0e8] tabular-nums">
                  {isVetOrGroomer ? '218' : '142'}
                </div>
              </div>
            </div>
          </div>
        )

      default:
        return null
    }
  }

  return (
    <div className="min-h-screen bg-[#080808] text-[#f5f0e8] flex flex-col">
      {/* Clean 3-Zone Top Bar Contract (56px on mobile, 64px on sm+) */}
      <header className="sticky top-0 z-40 h-14 sm:h-16 px-4 sm:px-6 border-b border-white/[0.08] bg-[#080808]/95 backdrop-blur-md flex items-center justify-between gap-4">
        <Link href="/" className="whitespace-nowrap shrink-0">
          <BrandLogo variant="nav" />
        </Link>

        <nav
          aria-label="Navigacija demo okruženja"
          className="hidden md:flex items-center gap-6 text-sm text-[#f5f0e8]/65"
        >
          <Link href="/" className="hover:text-[#D4AF37] transition-colors whitespace-nowrap shrink-0">
            Početna
          </Link>
          <Link href="/#cijene" className="hover:text-[#D4AF37] transition-colors whitespace-nowrap shrink-0">
            Cijene
          </Link>
          <Link href="/blog" className="hover:text-[#D4AF37] transition-colors whitespace-nowrap shrink-0">
            Vodiči
          </Link>
          <Link href="/login" className="hover:text-[#D4AF37] transition-colors whitespace-nowrap shrink-0">
            Prijava
          </Link>
        </nav>

        <div className="flex items-center shrink-0">
          <Link
            href="/registracija"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 sm:px-4 rounded-[10px] text-xs sm:text-sm font-semibold bg-[#D4AF37] hover:bg-[#E8C95A] text-[#080808] transition-colors whitespace-nowrap shrink-0"
          >
            Pokreni besplatno
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </Link>
        </div>
      </header>

      {/* Workspace Body */}
      <div className="flex-1 flex flex-col lg:flex-row">
        {/* Desktop Sidebar Navigation (hidden on <lg; mobile uses Bottom Tab Bar + Drawer) */}
        <aside className="hidden lg:flex lg:flex-col lg:w-[252px] border-r border-white/[0.08] bg-[#0B0B0B] shrink-0">
          <div className="px-4 py-4 border-b border-white/[0.08]">
            <div className="text-sm font-semibold text-[#f5f0e8] truncate">
              {currentSalon.salonNaziv}
            </div>
            <div className="text-xs text-[#f5f0e8]/50 mt-0.5 truncate">
              {currentSalon.grad} · {isVetOrGroomer ? 'Veterinarski / Pet modul' : 'Salon modul'}
            </div>
          </div>

          <nav aria-label="Sekcije demo panela" className="flex flex-col gap-1 p-2.5">
            {navItems.map((item) => {
              const Icon = item.icon
              const isActive = aktivan === item.id
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setAktivan(item.id)}
                  className={`flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 text-left ${
                    isActive
                      ? 'bg-[#D4AF37]/12 text-[#D4AF37] border border-[#D4AF37]/25'
                      : 'text-[#f5f0e8]/65 hover:text-[#f5f0e8] hover:bg-white/[0.04] border border-transparent'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" strokeWidth={1.7} aria-hidden="true" />
                  <span>{item.label}</span>
                </button>
              )
            })}
          </nav>
        </aside>

        {/* Main Viewport */}
        <main className="flex-1 min-w-0 px-4 pt-5 pb-24 sm:px-8 sm:py-8 lg:pb-8">
          <div className="max-w-[1160px] mx-auto space-y-5 sm:space-y-6">
            {/* Workspace Header + Industry Segmented Switcher */}
            <div className="flex flex-col xl:flex-row xl:items-end justify-between gap-4 pb-5 border-b border-white/[0.08]">
              <div>
                <div className="text-xs text-[#f5f0e8]/55 mb-1.5 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                  <span className="lg:hidden font-medium text-[#f5f0e8]">{currentSalon.salonNaziv}</span>
                  <span className="lg:hidden text-[#f5f0e8]/30" aria-hidden="true">·</span>
                  <span>
                    Demo radna tabla / <span className="text-[#D4AF37]">{currentSalon.naziv}</span>
                  </span>
                </div>
                <h1
                  className="text-2xl sm:text-3xl font-bold text-[#f5f0e8] tracking-tight"
                  style={{ fontFamily: 'Georgia, serif' }}
                >
                  {activeNav.label}
                </h1>
                <p className="text-xs sm:text-sm text-[#f5f0e8]/60 mt-1">
                  {currentSalon.desc}
                </p>
              </div>

              {/* 4-Vertical Segmented Control (2x2 touch grid on mobile, inline pill strip on sm+) */}
              <div
                role="tablist"
                aria-label="Izbor djelatnosti za demo prikaz"
                className="grid grid-cols-2 sm:inline-flex items-center gap-1 p-1 rounded-xl bg-[#111111] border border-white/[0.08] w-full sm:w-auto self-start xl:self-auto"
              >
                {DJELATNOSTI_DEMO.map((d) => {
                  const selected = djelatnost === d.id
                  return (
                    <button
                      key={d.id}
                      type="button"
                      role="tab"
                      aria-selected={selected}
                      onClick={() => {
                        setDjelatnostOverride(d.id)
                        setAktivan('pregled')
                      }}
                      className={`min-h-[40px] sm:min-h-0 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                        selected
                          ? 'bg-[#D4AF37] text-[#080808] font-semibold'
                          : 'text-[#f5f0e8]/65 hover:text-[#f5f0e8]'
                      }`}
                    >
                      {d.kratkiNaziv}
                    </button>
                  )
                })}
              </div>
            </div>

            {/* Quiet Contextual Demo Notice */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 sm:gap-3 py-3 px-4 rounded-xl bg-[#111111] border border-white/[0.08] text-xs text-[#f5f0e8]/70">
              <span>
                Interaktivni demo prikaz za{' '}
                <strong className="text-[#f5f0e8] font-medium">{currentSalon.salonNaziv}</strong> —{' '}
                {isVetOrGroomer
                  ? 'uključuje kartone ljubimaca, alergije, kliničke posjete i lojalnost.'
                  : 'uključuje kartone klijenata, formule boja, zalihe i lojalnost.'}
              </span>
              <Link
                href="/registracija"
                className="font-semibold text-[#D4AF37] hover:underline whitespace-nowrap shrink-0 self-start sm:self-auto"
              >
                Kreiraj svoj izlog →
              </Link>
            </div>

            {/* Active View Content */}
            {renderContent()}
          </div>
        </main>
      </div>

      {/* Mobile Fixed Bottom Navigation Bar (<lg, 60px height matching <=15% mobile sticky cap) */}
      <nav
        aria-label="Mobilna navigacija demo panela"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 h-[60px] bg-[#0B0B0B]/95 backdrop-blur-md border-t border-white/[0.08] grid grid-cols-5 items-center"
      >
        {primaryMobileTabs.map((item) => {
          const Icon = item.icon
          const isActive = aktivan === item.id && !mobileMenuOpen
          const shortLabel =
            item.id === 'kartoni'
              ? 'Kartoni'
              : item.id === 'klijenti'
                ? 'Klijenti'
                : item.label
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setAktivan(item.id)
                setMobileMenuOpen(false)
              }}
              className={`h-full min-h-[44px] flex flex-col items-center justify-center gap-1 px-1 transition-colors cursor-pointer ${
                isActive ? 'text-[#D4AF37]' : 'text-[#f5f0e8]/60 hover:text-[#f5f0e8]'
              }`}
            >
              <Icon className="w-[18px] h-[18px] shrink-0" strokeWidth={1.8} aria-hidden="true" />
              <span className="text-[10px] font-medium tracking-tight leading-none truncate max-w-full">
                {shortLabel}
              </span>
            </button>
          )
        })}

        <button
          type="button"
          onClick={() => setMobileMenuOpen((prev) => !prev)}
          aria-expanded={mobileMenuOpen}
          className={`h-full min-h-[44px] flex flex-col items-center justify-center gap-1 px-1 transition-colors cursor-pointer ${
            mobileMenuOpen || isOverflowTabActive
              ? 'text-[#D4AF37]'
              : 'text-[#f5f0e8]/60 hover:text-[#f5f0e8]'
          }`}
        >
          <Menu className="w-[18px] h-[18px] shrink-0" strokeWidth={1.8} aria-hidden="true" />
          <span className="text-[10px] font-medium tracking-tight leading-none">Moduli</span>
        </button>
      </nav>

      {/* Mobile Bottom Sheet Drawer for All Workspace Modules (<lg) */}
      {mobileMenuOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex flex-col justify-end">
          <div
            className="absolute inset-0 bg-black/70 backdrop-blur-xs"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />
          <div
            role="dialog"
            aria-label="Svi moduli demo panela"
            className="relative z-10 bg-[#111111] border-t border-white/[0.12] rounded-t-3xl px-4 pt-3 pb-6 max-h-[82vh] overflow-y-auto"
          >
            <div className="w-10 h-1 bg-white/20 rounded-full mx-auto mb-3" />

            <div className="flex items-center justify-between gap-3 pb-3 mb-3 border-b border-white/[0.08]">
              <div className="min-w-0">
                <div className="text-sm font-semibold text-[#f5f0e8] truncate">
                  {currentSalon.salonNaziv}
                </div>
                <div className="text-xs text-[#f5f0e8]/55 truncate">
                  {currentSalon.grad} · {currentSalon.naziv}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Zatvori meni"
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[#f5f0e8]/70 hover:text-[#f5f0e8] hover:bg-white/[0.05] cursor-pointer"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2">
              {navItems.map((item) => {
                const Icon = item.icon
                const isActive = aktivan === item.id
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setAktivan(item.id)
                      setMobileMenuOpen(false)
                    }}
                    className={`min-h-[44px] flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-medium text-left transition-colors cursor-pointer ${
                      isActive
                        ? 'bg-[#D4AF37]/15 text-[#D4AF37] border border-[#D4AF37]/30'
                        : 'bg-[#171717] text-[#f5f0e8]/80 border border-white/[0.06] hover:border-white/[0.14]'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" strokeWidth={1.7} aria-hidden="true" />
                    <span className="truncate">{item.label}</span>
                  </button>
                )
              })}
            </div>

            <div className="mt-4 pt-3 border-t border-white/[0.08] flex items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-4 text-[#f5f0e8]/65">
                <Link href="/" onClick={() => setMobileMenuOpen(false)} className="py-2 hover:text-[#D4AF37]">
                  Početna
                </Link>
                <Link href="/blog" onClick={() => setMobileMenuOpen(false)} className="py-2 hover:text-[#D4AF37]">
                  Vodiči
                </Link>
                <Link href="/login" onClick={() => setMobileMenuOpen(false)} className="py-2 hover:text-[#D4AF37]">
                  Prijava
                </Link>
              </div>
              <Link
                href="/registracija"
                className="font-semibold text-[#D4AF37] py-2 whitespace-nowrap"
              >
                Registracija →
              </Link>
            </div>
          </div>
        </div>
      )}

      {/* Subtle Toast Feedback (positioned cleanly above mobile bottom bar on <lg) */}
      {toastShow && (
        <div
          role="status"
          className="fixed bottom-20 left-4 right-4 sm:left-auto sm:bottom-6 sm:right-6 z-50 px-4 py-3 sm:py-2.5 rounded-xl bg-[#141414] border border-[#D4AF37]/30 text-xs sm:text-sm font-medium text-[#f5f0e8] shadow-xl text-center sm:text-left"
        >
          {toast}
        </div>
      )}
    </div>
  )
}

export default function DemoDashboard() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#080808]" />}>
      <DemoDashboardInner />
    </Suspense>
  )
}
