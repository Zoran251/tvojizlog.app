'use client'

import { useState, type ReactNode } from 'react'
import Link from 'next/link'
import { AnimatePresence, motion } from 'framer-motion'
import { ArrowRight, CalendarCheck2, ClipboardList, HeartHandshake, Scissors, ShieldCheck, Sparkles, PawPrint, Stethoscope } from 'lucide-react'
import { BG, CARD, GOLD, GOLD_DARK, GOLD_LIGHT } from './constants'
import { BrandLogo } from '@/components/brand-logo'
import { CookieSettingsTrigger } from '@/components/cookie-settings-trigger'
import { getFeaturedBlogPosts } from '@/lib/blog-posts'
import { HOW_TO_STEPS, LANDING_FAQS } from '@/lib/landing-seo-data'
import './landing-responsive.css'

function FadeIn({ children }: { children: ReactNode; delay?: number }) {
  return <div>{children}</div>
}

function FooterLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      className="text-sm text-[#f5f0e8]/55 hover:text-[#d4af37] transition-colors whitespace-nowrap"
    >
      {children}
    </Link>
  )
}

function FAQItem({ q, a }: { q: string; a: string }) {
  const [open, setOpen] = useState(false)
  return (
    <div
      onClick={() => setOpen(!open)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          setOpen(!open)
        }
      }}
      role="button"
      aria-expanded={open}
      tabIndex={0}
      className="bg-[#111111] border border-white/10 rounded-2xl mb-3 overflow-hidden cursor-pointer hover:border-[#d4af37]/30 transition-colors"
    >
      <div className="px-5 py-4 flex justify-between items-center gap-4">
        <span className="text-[#f5f0e8]/90 text-sm sm:text-base font-medium leading-snug">
          {q}
        </span>
        <motion.span
          animate={{ rotate: open ? 45 : 0 }}
          transition={{ duration: 0.2 }}
          className="text-[#d4af37] text-xl shrink-0"
          aria-hidden="true"
        >
          +
        </motion.span>
      </div>
      <AnimatePresence>
        {open ? (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="border-t border-white/10"
          >
            <p className="px-5 py-4 text-sm text-[#f5f0e8]/65 leading-relaxed">
              {a}
            </p>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  )
}

function PricingCard({
  naziv,
  cijena,
  period,
  opis,
  zlatni,
  isticanje,
  children,
}: {
  naziv: string
  cijena: string
  period: string
  opis: string
  zlatni: boolean
  isticanje: boolean
  children?: ReactNode
}) {
  return (
    <div
      className="lp-pricing-card flex flex-col text-center relative overflow-hidden shrink-0"
      style={{
        background: isticanje
          ? 'linear-gradient(160deg,#1f1800,#0f0e00)'
          : 'linear-gradient(160deg,#161616,#111111)',
        border: `1px solid ${zlatni ? GOLD : 'rgba(212,175,55,0.16)'}`,
        borderRadius: 24,
        padding: '38px 30px',
        width: '100%',
        maxWidth: 310,
      }}
    >
      {isticanje && (
        <div
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            height: 2,
            background: `linear-gradient(90deg,transparent,${GOLD},transparent)`,
          }}
        />
      )}
      <div className="flex items-center justify-center gap-2 text-xs font-semibold tracking-widest uppercase mb-4" style={{ color: zlatni ? GOLD : 'rgba(245,240,232,0.55)' }}>
        <span>{naziv}</span>
        {isticanje && (
          <>
            <span aria-hidden="true">·</span>
            <span className="text-[#f5f0e8]">Preporučujemo</span>
          </>
        )}
      </div>
      <div className="mb-2 tabular-nums">
        <span
          className="lp-price-big font-bold text-[#f5f0e8]"
          style={{ fontFamily: 'Georgia, serif' }}
        >
          {cijena}
        </span>
        <span className="text-sm text-[#f5f0e8]/45">{period}</span>
      </div>
      <p className="text-xs text-[#f5f0e8]/55 leading-relaxed mb-7 min-h-[38px]">
        {opis}
      </p>
      {children}
    </div>
  )
}

function ContactForm() {
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phone: '',
    subject: '',
    message: '',
    type: 'upit' as 'upit' | 'konsultacija',
  })
  const [status, setStatus] = useState<'idle' | 'submitting' | 'success' | 'error'>('idle')
  const [errorMsg, setErrorMsg] = useState('')

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    setFormData({ ...formData, [e.target.name]: e.target.value })
    setErrorMsg('')
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setStatus('submitting')
    setErrorMsg('')

    try {
      const res = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData),
      })
      const json = await res.json()

      if (!res.ok) {
        setStatus('error')
        setErrorMsg(json.error || 'Greška pri slanju. Pokušajte ponovo.')
        return
      }

      setStatus('success')
      if (json.redirectUrl) {
        setTimeout(() => {
          window.location.href = json.redirectUrl
        }, 1400)
      }
      setFormData({ name: '', email: '', phone: '', subject: '', message: '', type: 'upit' })
    } catch {
      setStatus('error')
      setErrorMsg('Mrežna greška. Pokušajte ponovo.')
    }
  }

  const inputClass =
    'w-full bg-black/40 border border-[#d4af37]/25 rounded-xl px-4 py-3.5 text-sm text-[#f5f0e8] placeholder:text-[#f5f0e8]/35 focus:border-[#d4af37] focus:outline-none transition-colors'
  const labelClass = 'block text-xs font-medium text-[#f5f0e8]/60 mb-1.5 text-left'

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-5 text-left">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className={labelClass} htmlFor="name">
            Ime i prezime *
          </label>
          <input
            id="name"
            name="name"
            type="text"
            placeholder="Vaše ime"
            value={formData.name}
            onChange={handleChange}
            required
            disabled={status === 'submitting'}
            className={inputClass}
          />
        </div>
        <div>
          <label className={labelClass} htmlFor="email">
            Email *
          </label>
          <input
            id="email"
            name="email"
            type="email"
            placeholder="email@primjer.com"
            value={formData.email}
            onChange={handleChange}
            required
            disabled={status === 'submitting'}
            className={inputClass}
          />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className={labelClass} htmlFor="phone">
            Telefon
          </label>
          <input
            id="phone"
            name="phone"
            type="tel"
            placeholder="+387 65 000 000"
            value={formData.phone}
            onChange={handleChange}
            disabled={status === 'submitting'}
            className={inputClass}
          />
        </div>
        <div>
          <label className={labelClass} htmlFor="subject">
            Naslov *
          </label>
          <input
            id="subject"
            name="subject"
            type="text"
            placeholder="Tema upita"
            value={formData.subject}
            onChange={handleChange}
            required
            disabled={status === 'submitting'}
            className={inputClass}
          />
        </div>
      </div>

      <div>
        <label className={labelClass} htmlFor="message">
          Poruka *
        </label>
        <textarea
          id="message"
          name="message"
          placeholder="Opišite vaš upit ili zašto želite konsultaciju..."
          value={formData.message}
          onChange={handleChange}
          required
          rows={5}
          disabled={status === 'submitting'}
          className={`${inputClass} resize-y min-h-[120px]`}
        />
      </div>

      <fieldset className="flex flex-col gap-3">
        <legend className={labelClass}>Tip upita *</legend>
        <div className="flex flex-wrap gap-6">
          <label className="flex items-center gap-2.5 cursor-pointer text-sm text-[#f5f0e8]/80">
            <input
              type="radio"
              name="type"
              value="upit"
              checked={formData.type === 'upit'}
              onChange={handleChange}
              style={{ accentColor: GOLD }}
              className="w-4 h-4"
              disabled={status === 'submitting'}
            />
            Opšti upit
          </label>
          <label className="flex items-center gap-2.5 cursor-pointer text-sm text-[#f5f0e8]/80">
            <input
              type="radio"
              name="type"
              value="konsultacija"
              checked={formData.type === 'konsultacija'}
              onChange={handleChange}
              style={{ accentColor: GOLD }}
              className="w-4 h-4"
              disabled={status === 'submitting'}
            />
            Želim konsultaciju
          </label>
        </div>
      </fieldset>

      {errorMsg && (
        <div className="bg-red-950/40 border border-red-500/30 rounded-xl px-4 py-3 text-red-300 text-sm">
          {errorMsg}
        </div>
      )}

      {status === 'success' && (
        <div className="bg-emerald-950/40 border border-emerald-500/30 rounded-xl p-4 text-emerald-300 text-sm text-center">
          {formData.type === 'konsultacija'
            ? 'Hvala! Preusmjeravamo vas na zakazivanje konsultacije...'
            : 'Hvala na upitu! Odgovorićemo u najkraćem roku.'}
        </div>
      )}

      <button
        type="submit"
        disabled={status === 'submitting' || status === 'success'}
        style={{
          background: `linear-gradient(135deg, ${GOLD}, ${GOLD_DARK})`,
        }}
        className="w-full py-4 px-6 rounded-xl text-[#0a0a0a] text-sm sm:text-base font-bold tracking-wide cursor-pointer disabled:opacity-60 transition-opacity"
      >
        {status === 'submitting'
          ? 'Šaljemo...'
          : status === 'success'
            ? 'Poslato'
            : 'Pošalji upit →'}
      </button>
    </form>
  )
}

const HERO_VERTICALS = [
  {
    id: 'frizer',
    tabLabel: 'Frizer & Barber',
    icon: Scissors,
    salonName: 'Salon Elegance',
    slugPreview: 'salon-elegance',
    thoughtTitle: 'Frizerski i barber salon',
    thoughtText: 'Stolica puna, telefon zvoni — vrijeme je za online red.',
    glassHeadline: 'Vrhunski stil bez čekanja',
    glassSub: 'Odaberite frizera i slobodan termin u par sekundi.',
    ctaLabel: 'Zakažite šišanje',
    navLinks: ['Usluge', 'Tim', 'Cijene', 'Recenzije'],
    widgetTitle: 'Danas slobodni',
    widgetRows: [
      { left: 'Marko · Fade', right: '10:30' },
      { left: 'Ana · Balayage', right: '13:00' },
      { left: 'Luka · Šišanje', right: '16:30' },
    ],
    theme: {
      glassBg: 'linear-gradient(135deg, rgba(18,13,7,0.54), rgba(8,7,5,0.40), rgba(26,19,8,0.50))',
      glassBorder: 'rgba(212,175,55,0.30)',
      accent: '#E8C95A',
      buttonBg: '#D4AF37',
      buttonText: '#080808',
      buttonRadius: 'rounded-lg',
      headingFont: 'Georgia, serif',
      headingItalic: false,
      glowShadow: 'inset 0 0 48px rgba(212,175,55,0.10)',
    },
    cards: [
      { label: 'Frizerske usluge', icon: Scissors },
      { label: 'Online zakazivanje', icon: CalendarCheck2 },
      { label: 'Formule i lojalnost', icon: ClipboardList },
    ],
  },
  {
    id: 'kozmetika',
    tabLabel: 'Kozmetika & Spa',
    icon: Sparkles,
    salonName: 'Aura Beauty Studio',
    slugPreview: 'aura-beauty',
    thoughtTitle: 'Kozmetika i spa centar',
    thoughtText: 'Mir u kabini za tretmane bez prekidanja pozivima.',
    glassHeadline: 'Njega i mir u svakom tretmanu',
    glassSub: 'Pregled cijena, smjena i recenzija na jednom mjestu.',
    ctaLabel: 'Rezervišite tretman',
    navLinks: ['Tretmani', 'Galerija', 'Cjenovnik', 'Utisci'],
    widgetTitle: 'Popularni tretmani',
    widgetRows: [
      { left: 'Hidro-facial · 60m', right: '45€' },
      { left: 'Masaža lica · 45m', right: '35€' },
      { left: 'Gel manikir', right: '25€' },
    ],
    theme: {
      glassBg: 'linear-gradient(135deg, rgba(30,14,20,0.52), rgba(14,8,11,0.38), rgba(40,18,26,0.48))',
      glassBorder: 'rgba(242,181,185,0.34)',
      accent: '#F5C2C7',
      buttonBg: '#F2B5B9',
      buttonText: '#1A0B0E',
      buttonRadius: 'rounded-full',
      headingFont: 'Georgia, serif',
      headingItalic: true,
      glowShadow: 'inset 0 0 48px rgba(242,181,185,0.12)',
    },
    cards: [
      { label: 'Spa i tretmani', icon: Sparkles },
      { label: 'Online zakazivanje', icon: CalendarCheck2 },
      { label: 'Provjerene recenzije', icon: ShieldCheck },
    ],
  },
  {
    id: 'grumer',
    tabLabel: 'Grumer',
    icon: PawPrint,
    salonName: 'Paw Spa Gruming',
    slugPreview: 'paw-spa',
    thoughtTitle: 'Gruming salon za ljubimce',
    thoughtText: 'Kartoni ljubimaca, ponašanje i zakazivanje jednim klikom.',
    glassHeadline: 'Pažljiva njega vaših ljubimaca',
    glassSub: 'Tačni termini kupanja i šišanja prema rasi i potrebama.',
    ctaLabel: 'Zakažite njegu',
    navLinks: ['Paketi', 'Kartoni', 'Cijene', 'Kontakt'],
    widgetTitle: 'Paketi po veličini',
    widgetRows: [
      { left: 'Mali pas · Komplet', right: '25€' },
      { left: 'Srednji pas · Njega', right: '35€' },
      { left: 'Karton ljubimca', right: 'Aktivan' },
    ],
    theme: {
      glassBg: 'linear-gradient(135deg, rgba(7,26,20,0.54), rgba(5,16,13,0.40), rgba(10,34,26,0.50))',
      glassBorder: 'rgba(95,211,162,0.34)',
      accent: '#8CE7BE',
      buttonBg: '#5FD3A2',
      buttonText: '#051A12',
      buttonRadius: 'rounded-xl',
      headingFont: 'system-ui, -apple-system, sans-serif',
      headingItalic: false,
      glowShadow: 'inset 0 0 48px rgba(95,211,162,0.12)',
    },
    cards: [
      { label: 'Gruming usluge', icon: PawPrint },
      { label: 'Online zakazivanje', icon: CalendarCheck2 },
      { label: 'Kartoni ljubimaca', icon: ClipboardList },
    ],
  },
  {
    id: 'veterinar',
    tabLabel: 'Veterinar',
    icon: Stethoscope,
    salonName: 'VetCare Ambulanta',
    slugPreview: 'vetcare-ambulanta',
    thoughtTitle: 'Veterinarska ambulanta',
    thoughtText: 'Kartoni pacijenata, vakcine i zakazivanje na jednom mjestu.',
    glassHeadline: 'Briga za vaše ljubimce',
    glassSub: 'Stručna njega, uvijek uz vas.',
    ctaLabel: 'Zakažite pregled',
    navLinks: ['Ambulanta', 'Vakcine', 'Dežurstvo', 'Kartoni'],
    widgetTitle: 'Ambulanta danas',
    widgetRows: [
      { left: 'Opšti pregled', right: '10:00' },
      { left: 'Vakcinacija', right: '11:30' },
      { left: 'Dežurstvo', right: '08–20h' },
    ],
    theme: {
      glassBg: 'linear-gradient(135deg, rgba(7,20,34,0.54), rgba(5,13,24,0.42), rgba(10,28,46,0.52))',
      glassBorder: 'rgba(56,189,248,0.34)',
      accent: '#7DD3FC',
      buttonBg: '#38BDF8',
      buttonText: '#041421',
      buttonRadius: 'rounded-md',
      headingFont: 'system-ui, -apple-system, sans-serif',
      headingItalic: false,
      glowShadow: 'inset 0 0 48px rgba(56,189,248,0.12)',
    },
    cards: [
      { label: 'Veterinarske usluge', icon: Stethoscope },
      { label: 'Online zakazivanje', icon: CalendarCheck2 },
      { label: 'Zdravi ljubimci', icon: HeartHandshake },
    ],
  },
] as const

export default function SalonProLanding() {
  const [activeVerticalId, setActiveVerticalId] = useState<string>('frizer')
  const [heroImgFailed, setHeroImgFailed] = useState(false)

  const activeVertical = HERO_VERTICALS.find((v) => v.id === activeVerticalId) ?? HERO_VERTICALS[0]
  const ActiveIcon = activeVertical.icon

  const djelatnostiPodrska = [
    {
      id: 'frizer',
      icon: Scissors,
      title: 'Frizer & Barber',
      href: '/frizeri',
      demoHref: '/demo?djelatnost=frizer',
      desc: 'Online termini bez prekidanja šišanja, formule boja po klijentu i evidencija utroška materijala.',
    },
    {
      id: 'kozmetika',
      icon: Sparkles,
      title: 'Kozmetika & Spa',
      href: '/kozmetika',
      demoHref: '/demo?djelatnost=kozmetika',
      desc: 'Mir u kabini za tretmane, pregledne smjene i pauze osoblja, galerija radova i verifikovane recenzije.',
    },
    {
      id: 'grumer',
      icon: PawPrint,
      title: 'Grumer za ljubimce',
      href: '/grumeri',
      demoHref: '/demo?djelatnost=grumer',
      desc: 'Zasebni kartoni za svakog psa ili mačku sa kilažom, napomenama o ponašanju i osjetljivostima.',
    },
    {
      id: 'veterinar',
      icon: Stethoscope,
      title: 'Veterinarska stanica',
      href: '/veterinari',
      demoHref: '/demo?djelatnost=veterinar',
      desc: 'Kartoni pacijenata, evidencija posjeta i kliničkih nalaza, alergije, vakcinacije i saglasnosti vlasnika.',
    },
  ]

  const features: Array<{ title: string; desc: string; highlight?: boolean }> = [
    {
      title: 'QR javni izlog',
      desc: 'Skeniranjem QR koda ili otvaranjem linka tvojizlog.app/frizeri/vas-salon klijenti odmah vide usluge, cijene i slobodne termine.',
    },
    {
      title: 'Online zakazivanje 24/7',
      desc: 'Klijenti biraju uslugu, zaposlenog i termin sami, i noću i vikendom. Vi potvrđujete i radite bez telefona u ruci.',
    },
    {
      title: 'Lager i sirovine',
      desc: 'Pratite zalihe boja, preparata, šampona ili vakcina u realnom vremenu uz upozorenja prije nego što ponestanu.',
    },
    {
      title: 'Automatski podsjetnici',
      desc: 'Email i push obavještenja šalju se 24 sata i 1 sat prije termina. Manje zaborava, puniji i mirniji raspored.',
    },
    {
      title: 'Analitika i kartoni',
      desc: 'Prihodi, najtraženiji tretmani, formule boja za salone ili kartoni ljubimaca i posjeta za veterinare i grumere.',
    },
    {
      title: 'Sigurnost i saglasnosti',
      desc: 'Podaci klijenata i ljubimaca su zaštićeni po svakom pojedinačnom salonu uz jasne zapise saglasnosti.',
    },
    {
      title: 'Lokalna crna lista',
      desc: 'Zaštita od klijenata koji se često ne pojave ili otkazuju u posljednji čas — izolovano isključivo za vaš salon, uz ugrađen sistem žalbi.',
      highlight: true,
    },
  ]

  return (
    <div className="lp-page min-h-screen text-[#f5f0e8]" style={{ background: BG }}>
      {/* 1. HERO SEKCIJA */}
      <section className="relative w-full bg-[#080808] overflow-x-clip">
        {/* NAVIGACIJA */}
        <header className="sticky top-0 left-0 right-0 z-50 h-[68px] sm:h-[76px] px-[18px] sm:px-[4.5%] flex items-center justify-between gap-4 bg-[#080808]/98 border-b border-[#D4AF37]/20 backdrop-blur-md">
          <Link href="/" className="whitespace-nowrap shrink-0">
            <BrandLogo variant="nav" />
          </Link>

          <nav aria-label="Glavna navigacija" className="hidden md:flex items-center gap-4 lg:gap-[28px]">
            <a
              href="#o-nama"
              className="text-sm text-[#C7C7C7] hover:text-[#D4AF37] transition-colors duration-250 whitespace-nowrap shrink-0"
            >
              O nama
            </a>
            <a
              href="#kako-funkcionise"
              className="hidden xl:inline text-sm text-[#C7C7C7] hover:text-[#D4AF37] transition-colors duration-250 whitespace-nowrap shrink-0"
            >
              Kako radi
            </a>
            <a
              href="#primjeri"
              className="hidden xl:inline text-sm text-[#C7C7C7] hover:text-[#D4AF37] transition-colors duration-250 whitespace-nowrap shrink-0"
            >
              Primjeri
            </a>
            <a
              href="#blog"
              className="text-sm text-[#C7C7C7] hover:text-[#D4AF37] transition-colors duration-250 whitespace-nowrap shrink-0"
            >
              Blog
            </a>
            <Link
              href="/demo"
              className="text-sm text-[#C7C7C7] hover:text-[#D4AF37] transition-colors duration-250 whitespace-nowrap shrink-0"
            >
              Demo
            </Link>
            <Link
              href="/anketa"
              className="text-sm text-[#D4AF37] hover:text-[#E8C95A] font-medium transition-colors duration-250 whitespace-nowrap shrink-0"
            >
              Anketa
            </Link>
            <Link
              href="/login"
              className="text-sm text-[#C7C7C7] hover:text-[#D4AF37] transition-colors duration-250 whitespace-nowrap shrink-0"
            >
              Prijava
            </Link>
          </nav>

          <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
            <Link
              href="/anketa"
              className="md:hidden text-xs font-medium text-[#D4AF37] hover:text-[#E8C95A] px-2.5 py-2 rounded-[10px] border border-[#D4AF37]/35 whitespace-nowrap shrink-0 transition-colors"
            >
              Anketa
            </Link>
            <Link
              href="/registracija"
              className="bg-[#D4AF37] hover:bg-[#E8C95A] hover:-translate-y-0.5 text-[#080808] px-[14px] py-[11px] sm:px-6 sm:py-[13px] rounded-[10px] text-xs sm:text-sm font-bold transition-all duration-250 whitespace-nowrap shrink-0"
            >
              Počni besplatno
            </Link>
          </div>
        </header>

        {/* HERO VIZUAL */}
        <div className="relative w-full min-h-[600px] sm:min-h-0 sm:aspect-[16/9] max-w-[1600px] mx-auto overflow-hidden flex items-end border-b border-white/10">
          {heroImgFailed ? (
            <div className="absolute inset-0 bg-gradient-to-br from-[#1b1507] via-[#0e0c07] to-[#080808]" />
          ) : (
            /* eslint-disable-next-line @next/next/no-img-element */
            <img
              src="/assets/hero/hero_iz_misli_u_izlog_dark_gold.jpg"
              alt="Od poslovne ideje do profesionalnog digitalnog izloga"
              referrerPolicy="no-referrer"
              onError={() => setHeroImgFailed(true)}
              className="absolute inset-0 w-full h-full object-cover object-[55%_center] sm:object-center"
            />
          )}

          {/* .hero-shade (Mobile < sm vs Desktop/Tablet sm+) */}
          <div
            className="sm:hidden absolute inset-0 pointer-events-none"
            style={{
              background:
                'linear-gradient(0deg, rgba(5,5,5,0.96) 0%, rgba(5,5,5,0.65) 38%, rgba(5,5,5,0.05) 100%)',
            }}
          />
          <div
            className="hidden sm:block absolute inset-0 pointer-events-none"
            style={{
              background:
                'linear-gradient(90deg, rgba(5,5,5,0.82) 0%, rgba(5,5,5,0.42) 31%, rgba(5,5,5,0.04) 68%), linear-gradient(0deg, rgba(5,5,5,0.55) 0%, transparent 45%)',
            }}
          />

          {/* Top-left: 4-Vertical Interactive Switcher */}
          <div className="absolute top-3 left-[18px] right-[18px] sm:right-auto sm:top-[3%] sm:left-[2.5%] z-20">
            <div
              role="tablist"
              aria-label="Izaberi djelatnost u hero prikazu"
              className="flex sm:inline-flex items-center gap-1 p-1 rounded-xl bg-[#080808]/88 backdrop-blur-md border border-[#D4AF37]/30 overflow-x-auto"
            >
              {HERO_VERTICALS.map((v) => (
                <button
                  key={v.id}
                  type="button"
                  role="tab"
                  aria-selected={activeVerticalId === v.id}
                  onClick={() => setActiveVerticalId(v.id)}
                  className={`flex-1 sm:flex-initial px-2 md:px-2.5 lg:px-3 py-1.5 rounded-lg text-[10px] md:text-[11px] lg:text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    activeVerticalId === v.id
                      ? 'font-semibold'
                      : 'text-[#F5F5F5]/80 hover:text-[#F5F5F5]'
                  }`}
                  style={
                    activeVerticalId === v.id
                      ? { backgroundColor: activeVertical.theme.buttonBg, color: activeVertical.theme.buttonText }
                      : undefined
                  }
                >
                  {v.tabLabel}
                </button>
              ))}
            </div>
          </div>

          {/* Center-top: Thought Cloud Dynamic Content (sm+) */}
          <div className="hidden sm:flex absolute top-[10%] left-[23.5%] w-[25%] h-[24%] z-10 flex-col items-center justify-center text-center px-2 pointer-events-none">
            <ActiveIcon className="w-3.5 h-3.5 md:w-4 md:h-4 lg:w-5 lg:h-5 text-[#8a650c] mb-0.5 md:mb-1 shrink-0" aria-hidden="true" />
            <div className="text-[10px] md:text-xs lg:text-sm font-bold text-[#1a1405] leading-tight">
              {activeVertical.thoughtTitle}
            </div>
            <p className="hidden md:line-clamp-2 text-[10px] lg:text-xs text-[#3b2d0b] leading-snug mt-0.5 max-w-[210px]">
              {activeVertical.thoughtText}
            </p>
          </div>

          {/* Right Side: Website Integrated Flush Inside the Glass Building Wall (sm+) */}
          <div
            className="hidden sm:block absolute top-[18.8%] bottom-[15.6%] right-[3.4%] left-[41.75%] z-20"
            style={{ perspective: 'min(75vw, 1200px)' }}
          >
            <div
              key={activeVertical.id}
              className="relative w-full h-full backdrop-blur-[2px] rounded-[3px] p-3 md:p-4 lg:p-6 flex flex-col justify-between overflow-hidden transition-all duration-300"
              style={{
                background: activeVertical.theme.glassBg,
                border: `1px solid ${activeVertical.theme.glassBorder}`,
                boxShadow: activeVertical.theme.glowShadow,
                transform: 'rotateY(-27deg) skewY(-5.4deg)',
                transformOrigin: 'right center',
              }}
            >
              {/* Architectural Glass Pane Mullions & Specular Reflection */}
              <div
                className="absolute inset-0 pointer-events-none"
                style={{
                  background:
                    'linear-gradient(122deg, rgba(255,255,255,0.09) 0%, rgba(255,255,255,0.02) 30%, transparent 52%, rgba(255,255,255,0.04) 100%)',
                }}
              />
              <div className="absolute inset-y-0 left-[26%] w-px bg-black/40 border-r border-white/[0.06] pointer-events-none" />
              <div className="absolute inset-y-0 left-[54%] w-px bg-black/40 border-r border-white/[0.06] pointer-events-none" />
              <div className="absolute inset-y-0 left-[79%] w-px bg-black/40 border-r border-white/[0.06] pointer-events-none" />

              {/* Glass Storefront Header */}
              <div className="relative z-10 flex items-center justify-between gap-2 pb-2 md:pb-2.5 border-b border-white/15">
                <div className="flex items-center gap-1.5 md:gap-2 min-w-0">
                  <div
                    className="w-7 h-7 md:w-8 md:h-8 rounded-lg flex items-center justify-center shrink-0 bg-black/40"
                    style={{ border: `1px solid ${activeVertical.theme.glassBorder}` }}
                  >
                    <ActiveIcon
                      className="w-3.5 h-3.5 md:w-4 md:h-4"
                      style={{ color: activeVertical.theme.accent }}
                      aria-hidden="true"
                    />
                  </div>
                  <div className="min-w-0">
                    <div className="text-[11px] md:text-xs lg:text-sm font-bold text-[#F5F5F5] truncate drop-shadow-sm">
                      {activeVertical.salonName}
                    </div>
                    <div
                      className="text-[8px] md:text-[9px] lg:text-[11px] truncate"
                      style={{ color: activeVertical.theme.accent }}
                    >
                      www.tvojizlog.app/{activeVertical.slugPreview}
                    </div>
                  </div>
                </div>

                <div className="hidden xl:flex items-center gap-3 text-[11px] text-[#F5F5F5]/80 shrink-0">
                  {activeVertical.navLinks.map((navItem) => (
                    <span key={navItem}>{navItem}</span>
                  ))}
                </div>

                <Link
                  href={`/demo?djelatnost=${activeVertical.id}`}
                  className={`px-2 py-1 md:px-2.5 lg:px-3 lg:py-1.5 ${activeVertical.theme.buttonRadius} bg-black/35 text-[9px] md:text-[10px] lg:text-xs font-semibold transition-colors whitespace-nowrap shrink-0`}
                  style={{
                    border: `1px solid ${activeVertical.theme.glassBorder}`,
                    color: activeVertical.theme.accent,
                  }}
                >
                  Otvori izlog
                </Link>
              </div>

              {/* Glass Storefront Body */}
              <div className="relative z-10 flex items-center justify-between gap-3 py-1 md:py-2 my-auto">
                <div className="min-w-0 flex-1">
                  <h2
                    className={`font-bold text-[#F5F5F5] leading-tight mb-1 md:mb-1.5 drop-shadow-[0_2px_10px_rgba(0,0,0,0.65)] ${
                      activeVertical.theme.headingItalic ? 'italic' : ''
                    }`}
                    style={{
                      fontFamily: activeVertical.theme.headingFont,
                      fontSize: 'clamp(0.9rem, 1.85vw, 1.8rem)',
                      textWrap: 'balance',
                    }}
                  >
                    {activeVertical.glassHeadline}
                  </h2>
                  <p className="hidden md:line-clamp-2 text-[10px] lg:text-xs text-[#F5F5F5]/85 mb-2.5 lg:mb-3 max-w-xs drop-shadow-[0_1px_6px_rgba(0,0,0,0.65)]">
                    {activeVertical.glassSub}
                  </p>
                  <Link
                    href={`/demo?djelatnost=${activeVertical.id}`}
                    className={`inline-flex items-center gap-1 md:gap-1.5 px-2.5 py-1 md:px-3.5 md:py-1.5 ${activeVertical.theme.buttonRadius} text-[9px] md:text-[10px] lg:text-xs font-bold hover:opacity-90 transition-opacity whitespace-nowrap shadow-md`}
                    style={{
                      backgroundColor: activeVertical.theme.buttonBg,
                      color: activeVertical.theme.buttonText,
                    }}
                  >
                    {activeVertical.ctaLabel}
                    <ArrowRight className="w-2.5 h-2.5 md:w-3 md:h-3" aria-hidden="true" />
                  </Link>
                </div>

                <div
                  className="hidden lg:block bg-black/40 backdrop-blur-sm rounded-lg p-2.5 w-40 xl:w-48 shrink-0"
                  style={{ border: `1px solid ${activeVertical.theme.glassBorder}` }}
                >
                  <div
                    className="text-[10px] font-semibold mb-1.5"
                    style={{ color: activeVertical.theme.accent }}
                  >
                    {activeVertical.widgetTitle}
                  </div>
                  <div className="space-y-1 text-[10px] xl:text-[11px] text-[#F5F5F5]/90 tabular-nums">
                    {activeVertical.widgetRows.map((row) => (
                      <div key={row.left} className="flex justify-between gap-2">
                        <span className="truncate">{row.left}</span>
                        <span className="shrink-0 font-medium" style={{ color: activeVertical.theme.accent }}>
                          {row.right}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Glass Storefront Bottom 3 Tiles */}
              <div className="relative z-10 grid grid-cols-3 gap-1.5 md:gap-2">
                {activeVertical.cards.map((card) => {
                  const CardIcon = card.icon
                  return (
                    <div
                      key={card.label}
                      className="bg-black/35 backdrop-blur-sm rounded-lg px-1.5 py-1.5 md:px-2 md:py-2 lg:py-2.5 flex flex-col items-center justify-center text-center gap-0.5 md:gap-1"
                      style={{ border: `1px solid ${activeVertical.theme.glassBorder}` }}
                    >
                      <CardIcon
                        className="w-3 h-3 md:w-3.5 md:h-3.5 lg:w-4 lg:h-4 shrink-0"
                        style={{ color: activeVertical.theme.accent }}
                        aria-hidden="true"
                      />
                      <span className="text-[8px] md:text-[9px] lg:text-[11px] font-medium text-[#F5F5F5] leading-tight line-clamp-1">
                        {card.label}
                      </span>
                    </div>
                  )
                })}
              </div>
            </div>
          </div>

          {/* NASLOV I DUGMAD (.hero-copy) */}
          <div className="relative z-20 w-full sm:w-[58%] md:w-[54%] lg:w-[48%] px-[22px] pb-[42px] sm:pl-[4.5%] sm:pr-0 sm:pb-[28px] md:pb-[44px] lg:pb-[65px]">
            <p className="flex items-center gap-[10px] text-[#D4AF37] text-[10px] sm:text-[11px] font-bold tracking-[2px] uppercase mb-3 sm:mb-[22px]">
              <span className="block w-[25px] h-[2px] bg-[#D4AF37] shrink-0" aria-hidden="true" />
              TVOJA IDEJA. TVOJ BIZNIS. TVOJ IZLOG.
            </p>

            <h1
              className="font-bold text-[#F5F5F5] leading-[1.02] tracking-[-1.5px] sm:tracking-[-2px] m-0 text-[45px] sm:text-[clamp(28px,4.8vw,76px)]"
              style={{
                fontFamily: 'Georgia, serif',
                textWrap: 'balance',
              }}
            >
              Iz tvojih misli
              <br />
              u tvoj <span className="text-[#D4AF37]">izlog.</span>
            </h1>

            <p className="text-[#E5E5E5] text-[15px] sm:text-[18px] mt-4 sm:mt-[20px] mb-6 sm:mb-[28px] leading-snug">
              Svaki biznis zaslužuje da bude viđen.
            </p>

            <div className="flex items-stretch sm:items-center gap-[12px] flex-wrap">
              <Link
                href="/registracija"
                className="w-full sm:w-auto min-h-[48px] px-[22px] inline-flex items-center justify-center gap-[12px] rounded-[11px] text-[14px] font-bold bg-[#D4AF37] hover:bg-[#E8C95A] hover:-translate-y-0.5 text-[#080808] shadow-[0_8px_25px_rgba(212,175,55,0.2)] transition-all duration-250 whitespace-nowrap"
              >
                Kreiraj svoj izlog
                <span aria-hidden="true">→</span>
              </Link>

              <Link
                href={`/demo?djelatnost=${activeVertical.id}`}
                className="w-full sm:w-auto min-h-[48px] px-[22px] inline-flex items-center justify-center gap-[12px] rounded-[11px] text-[14px] font-bold border border-[#D4AF37]/55 text-[#F5F5F5] bg-[#080808]/65 hover:bg-[#D4AF37]/12 hover:border-[#D4AF37] transition-all duration-250 whitespace-nowrap"
              >
                Pogledaj demo
              </Link>
            </div>
          </div>
        </div>

        <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-8 pb-14">

          {/* 4-column summary strip below hero */}
          <div className="mt-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              { num: '01.', title: 'QR izlog za 5 min', desc: 'Kratak link tvojizlog.app/vas-salon i spreman QR kod za lokal.' },
              { num: '02.', title: 'Podsjetnici 24h i 1h', desc: 'Automatska email i push obavještenja čuvaju vaš kalendar.' },
              { num: '03.', title: 'Kartoni po struci', desc: 'Formule boja za salone, kartoni ljubimaca za veterinare i grumere.' },
              { num: '04.', title: 'Lokalna crna lista', desc: 'Zaštita od učestalih nedolazaka po pravilima vašeg tima.' },
            ].map((item) => (
              <div
                key={item.num}
                className="bg-[#111111] border border-white/10 rounded-xl p-5"
              >
                <div className="text-xs font-semibold text-[#d4af37] mb-1.5 tabular-nums">
                  {item.num} {item.title}
                </div>
                <p className="text-xs sm:text-sm text-[#f5f0e8]/65 leading-relaxed">
                  {item.desc}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 02. O NAMA – ZAŠTO POSTOJIMO */}
      <section id="o-nama" className="py-20 px-4 sm:px-6 border-t border-white/10 bg-[#0b0b0b]">
        <div className="max-w-6xl mx-auto">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
            <div className="lg:col-span-5">
              <p className="text-xs uppercase tracking-widest text-[#d4af37] font-semibold mb-3">
                O nama — Zašto postojimo
              </p>
              <h2
                className="text-3xl sm:text-4xl font-bold text-[#f5f0e8] leading-tight mb-4"
                style={{ fontFamily: 'Georgia, serif', textWrap: 'balance' }}
              >
                Napravljen za ljude koji rade rukama, ne za IT timove
              </h2>
              <p className="text-sm sm:text-base text-[#f5f0e8]/70 leading-relaxed">
                Tvoj Izlog je nastao iz jednostavne potrebe lokalnih salona i ambulanti u regionu: da klijent za 20 sekundi vidi cijene i zakaže termin sam, dok ti radiš svoj posao u miru.
              </p>
            </div>

            <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-6">
              <div className="bg-[#141414] border border-white/10 rounded-2xl p-6">
                <h3 className="text-sm uppercase tracking-wider text-[#d4af37] font-semibold mb-2">
                  Naša misija
                </h3>
                <p className="text-sm text-[#f5f0e8]/75 leading-relaxed">
                  Vratiti vlasnicima salona i ambulanti miran radni dan bez stalnog zvonjenja telefona, večernjeg prepisivanja poruka i praznih termina zbog zaboravnih klijenata.
                </p>
              </div>

              <div className="bg-[#141414] border border-white/10 rounded-2xl p-6">
                <h3 className="text-sm uppercase tracking-wider text-[#d4af37] font-semibold mb-2">
                  Naša vizija
                </h3>
                <p className="text-sm text-[#f5f0e8]/75 leading-relaxed">
                  Da svaki lokalni biznis u BiH, Srbiji i regionu za pet minuta dobije profesionalan digitalni izlog na vlastitom linku — pregledan klijentima i prepoznatljiv na pretrazi.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 03. KAKO FUNKCIONIŠE */}
      <section id="kako-funkcionise" className="py-20 px-4 sm:px-6 border-t border-white/10 bg-[#070707]">
        <div className="max-w-6xl mx-auto">
          <div className="max-w-2xl mb-12">
            <p className="text-xs uppercase tracking-widest text-[#d4af37] font-semibold mb-3">
              Kako funkcioniše
            </p>
            <h2
              className="text-3xl sm:text-4xl font-bold text-[#f5f0e8] leading-tight mb-3"
              style={{ fontFamily: 'Georgia, serif', textWrap: 'balance' }}
            >
              Od registracije do prvih online termina za 5 minuta
            </h2>
            <p className="text-sm sm:text-base text-[#f5f0e8]/65 leading-relaxed">
              Bez programera, bez čekanja na izradu sajta i bez komplikovanih podešavanja. Sve radi u pregledaču odmah nakon otvaranja naloga.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {HOW_TO_STEPS.map((item) => (
              <div
                key={item.step}
                className="bg-[#111111] border border-white/10 rounded-2xl p-6 flex flex-col justify-between gap-4 hover:border-[#d4af37]/35 transition-colors"
              >
                <div>
                  <div className="flex items-center justify-between text-xs font-semibold mb-4 tabular-nums">
                    <span className="text-[#d4af37]">Korak {item.step}</span>
                    <span className="text-[#f5f0e8]/45">{item.durationNote}</span>
                  </div>
                  <h3 className="text-lg font-bold text-[#f5f0e8] leading-snug mb-2">
                    {item.name}
                  </h3>
                  <p className="text-sm text-[#f5f0e8]/65 leading-relaxed m-0">
                    {item.text}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 04. JEDAN IZLOG, RAZLIČITI BIZNISI */}
      <section id="biznisi" className="py-20 px-4 sm:px-6 border-t border-white/10 bg-[#0b0b0b]">
        <div className="max-w-6xl mx-auto">
          <div className="mb-10 flex flex-wrap items-end justify-between gap-4">
            <div className="max-w-2xl">
              <p className="text-xs uppercase tracking-widest text-[#d4af37] font-semibold mb-3">
                Jedan izlog, različiti biznisi
              </p>
              <h2
                className="text-3xl sm:text-4xl font-bold text-[#f5f0e8] leading-tight mb-2"
                style={{ fontFamily: 'Georgia, serif', textWrap: 'balance' }}
              >
                Prilagođen alat za svaku od 4 uslužne djelatnosti
              </h2>
              <p className="text-sm sm:text-base text-[#f5f0e8]/65">
                Svaka djelatnost automatski dobija namjenski meni, kartone, evidenciju i javni izlog.
              </p>
            </div>
            <Link href="/demo" className="text-sm font-semibold text-[#d4af37] hover:underline whitespace-nowrap">
              Uporedi sva 4 demo panela →
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {djelatnostiPodrska.map((d) => {
              const Icon = d.icon
              return (
                <div
                  key={d.id}
                  className="bg-[#141414] border border-white/10 rounded-2xl p-6 flex flex-col justify-between gap-5 hover:border-[#d4af37]/40 transition-colors"
                >
                  <div>
                    <div className="w-10 h-10 rounded-xl bg-[#d4af37]/10 border border-[#d4af37]/25 flex items-center justify-center text-[#d4af37] mb-4">
                      <Icon className="w-5 h-5" aria-hidden="true" />
                    </div>
                    <h3 className="text-lg font-bold text-[#f5f0e8] mb-2">{d.title}</h3>
                    <p className="text-sm text-[#f5f0e8]/65 leading-relaxed">{d.desc}</p>
                  </div>
                  <div className="flex items-center justify-between gap-3 pt-3 border-t border-white/10 text-xs font-medium">
                    <Link href={d.demoHref} className="text-[#d4af37] hover:underline whitespace-nowrap">
                      Otvori demo
                    </Link>
                    <Link href={d.href} className="text-[#f5f0e8]/75 hover:text-[#f5f0e8] whitespace-nowrap">
                      Partneri →
                    </Link>
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      </section>

      {/* 05. SVE ŠTO TI JE POTREBNO */}
      <section id="funkcionalnosti" className="lp-features border-t border-white/10">
        <FadeIn>
          <div className="lp-features-intro text-center">
            <p className="text-xs uppercase tracking-widest text-[#d4af37] font-semibold mb-4">
              Sve što ti je potrebno
            </p>
            <h2
              className="lp-features-h2 font-bold text-[#f5f0e8] mb-3.5"
              style={{ fontFamily: 'Georgia, serif', textWrap: 'balance' }}
            >
              Sve što ti treba. Ništa što ne treba.
            </h2>
            <p className="lp-features-lead text-[#f5f0e8]/60 leading-relaxed mx-auto">
              Jedan pregledan alat za zakazivanje, podsjetnike, kartone i zalihe bez suvišnih podešavanja.
            </p>
          </div>
        </FadeIn>

        <div className="lp-feature-grid">
          {features
            .filter((f) => !f.highlight)
            .map((f, i) => (
              <FadeIn key={f.title} delay={i * 0.05}>
                <div
                  className="lp-feature-card h-full border border-white/10 hover:border-[#d4af37]/35 transition-colors"
                  style={{ background: CARD }}
                >
                  <div className="text-xs font-semibold text-[#d4af37] mb-2 tabular-nums">
                    {String(i + 1).padStart(2, '0')}.
                  </div>
                  <h3 className="lp-feat-title text-[#f5f0e8] font-bold">
                    {f.title}
                  </h3>
                  <p className="lp-feat-desc text-[#f5f0e8]/60 m-0">
                    {f.desc}
                  </p>
                </div>
              </FadeIn>
            ))}
        </div>

        <FadeIn delay={0.2}>
          <div className="lp-spotlight bg-[#120b0b] border border-red-500/25 flex flex-col sm:flex-row items-start justify-between gap-6">
            <div>
              <div className="text-xs uppercase tracking-widest text-red-400 font-semibold mb-2">
                Zaštita rasporeda · Lokalno po salonu
              </div>
              <h3 className="text-[#f5f0e8] font-bold mb-2">Crna lista</h3>
              <p className="text-[#f5f0e8]/65 leading-relaxed m-0 max-w-3xl">
                Zaštita od klijenata koji često ne dolaze ili otkazuju u posljednji čas — po pravilima koje vi podesite, sa mehanizmom za poštenu žalbu i bez dijeljenja podataka sa drugim salonima.
              </p>
            </div>
            <Link
              href="/blog/kako-smanjiti-nedolaske-no-show-u-salonu"
              className="text-sm font-semibold text-[#d4af37] hover:underline whitespace-nowrap shrink-0"
            >
              Kako funkcioniše →
            </Link>
          </div>
        </FadeIn>
      </section>

      {/* 06. PRIMJERI DIGITALNIH IZLOGA */}
      <section id="primjeri" className="py-20 px-4 sm:px-6 border-t border-white/10 bg-[#0b0b0b]">
        <div className="max-w-6xl mx-auto">
          <div className="mb-10 flex flex-wrap items-end justify-between gap-4">
            <div className="max-w-2xl">
              <p className="text-xs uppercase tracking-widest text-[#d4af37] font-semibold mb-3">
                Primjeri digitalnih izloga
              </p>
              <h2
                className="text-3xl sm:text-4xl font-bold text-[#f5f0e8] leading-tight mb-2"
                style={{ fontFamily: 'Georgia, serif', textWrap: 'balance' }}
              >
                Pogledaj kako izgleda tvoj budući izlog
              </h2>
              <p className="text-sm sm:text-base text-[#f5f0e8]/65">
                Svaki izlog dobija vlastitu kratku adresu, cjenovnik i brzi kalendar zakazivanja prilagođen tvom brendu.
              </p>
            </div>
            <Link href="/demo" className="text-sm font-semibold text-[#d4af37] hover:underline whitespace-nowrap">
              Isprobaj interaktivni demo →
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {HERO_VERTICALS.map((v) => {
              const Icon = v.icon
              return (
                <article
                  key={v.id}
                  className="rounded-2xl p-6 flex flex-col justify-between gap-5 transition-colors"
                  style={{
                    background: v.theme.glassBg,
                    border: `1px solid ${v.theme.glassBorder}`,
                  }}
                >
                  <div>
                    <div className="flex items-center justify-between gap-3 pb-4 mb-4 border-b border-white/10">
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 bg-black/45"
                          style={{ border: `1px solid ${v.theme.glassBorder}` }}
                        >
                          <Icon className="w-5 h-5" style={{ color: v.theme.accent }} aria-hidden="true" />
                        </div>
                        <div className="min-w-0">
                          <h3 className="text-base font-bold text-[#F5F5F5] truncate">{v.salonName}</h3>
                          <div className="text-xs truncate" style={{ color: v.theme.accent }}>
                            tvojizlog.app/{v.slugPreview}
                          </div>
                        </div>
                      </div>
                      <span className="text-xs font-medium text-[#F5F5F5]/65 shrink-0">
                        {v.tabLabel}
                      </span>
                    </div>

                    <div
                      className={`text-xl font-bold text-[#F5F5F5] mb-1.5 ${v.theme.headingItalic ? 'italic' : ''}`}
                      style={{ fontFamily: v.theme.headingFont }}
                    >
                      {v.glassHeadline}
                    </div>
                    <p className="text-sm text-[#F5F5F5]/75 mb-4">
                      {v.glassSub}
                    </p>

                    <div className="bg-black/40 rounded-xl p-3.5 border border-white/10 space-y-2 text-xs tabular-nums">
                      <div className="font-semibold" style={{ color: v.theme.accent }}>
                        {v.widgetTitle}
                      </div>
                      {v.widgetRows.map((row) => (
                        <div key={row.left} className="flex items-center justify-between text-[#F5F5F5]/85">
                          <span>{row.left}</span>
                          <span className="font-medium" style={{ color: v.theme.accent }}>{row.right}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-3 pt-2">
                    <Link
                      href={`/demo?djelatnost=${v.id}`}
                      className={`inline-flex items-center gap-2 px-4 py-2.5 ${v.theme.buttonRadius} text-xs font-bold hover:opacity-90 transition-opacity`}
                      style={{
                        backgroundColor: v.theme.buttonBg,
                        color: v.theme.buttonText,
                      }}
                    >
                      {v.ctaLabel}
                      <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </Link>
                    <Link
                      href={`/${v.id}`}
                      className="text-xs font-medium text-[#F5F5F5]/75 hover:text-[#F5F5F5] whitespace-nowrap"
                    >
                      Aktivni izlozi →
                    </Link>
                  </div>
                </article>
              )
            })}
          </div>
        </div>
      </section>

      {/* 07. CIJENE I PAKETI */}
      <section id="cijene" className="lp-pricing border-t border-white/10">
        <FadeIn>
          <div className="text-center mb-12">
            <p className="text-xs uppercase tracking-widest text-[#d4af37] font-semibold mb-3">
              Cijene i paketi
            </p>
            <h2
              className="text-3xl sm:text-4xl font-bold text-[#f5f0e8] m-0"
              style={{ fontFamily: 'Georgia, serif' }}
            >
              Izaberi plan za svoj izlog
            </h2>
          </div>

          <div className="flex gap-6 justify-center flex-wrap items-stretch">
            <PricingCard
              naziv="Mjesečna"
              cijena="29,99€"
              period=" / mjesec"
              opis="Prve 2 sedmice besplatno. Otkaži kad želiš."
              zlatni={false}
              isticanje={false}
            >
              <Link
                href="/registracija"
                className="mt-auto block w-full py-3.5 px-6 rounded-xl bg-white/5 border border-[#d4af37]/25 text-[#f5f0e8]/85 text-sm font-medium hover:border-[#d4af37] transition-colors"
              >
                Izaberi mjesečnu →
              </Link>
            </PricingCard>

            <PricingCard
              naziv="Godišnja"
              cijena="299€"
              period=" / godina"
              opis={`≈ ${(299 / 12).toFixed(2).replace('.', ',')}€ mjesečno · Ušteda ${Math.round(29.99 * 12 - 299)}€`}
              zlatni={true}
              isticanje={true}
            >
              <Link
                href="/registracija"
                style={{ background: `linear-gradient(135deg, ${GOLD_LIGHT}, ${GOLD}, ${GOLD_DARK})` }}
                className="mt-auto block w-full py-3.5 px-6 rounded-xl text-[#0a0a0a] text-sm font-bold hover:opacity-95 transition-opacity"
              >
                Izaberi godišnju →
              </Link>
            </PricingCard>
          </div>

          <div className="text-center mt-8">
            <p className="text-[#f5f0e8]/50 text-xs sm:text-sm">
              Kartica nije potrebna za probni period · Svi planovi uključuju sve funkcije
            </p>
          </div>
        </FadeIn>
      </section>

      {/* 08. ČESTO POSTAVLJANA PITANJA (FAQ) */}
      <section id="faq" className="lp-faq pt-16 border-t border-white/10">
        <FadeIn>
          <p className="text-xs uppercase tracking-widest text-[#d4af37] font-semibold text-center mb-3">
            Često postavljana pitanja
          </p>
          <h2
            className="lp-faq-h2 font-bold text-center text-[#f5f0e8]"
            style={{ fontFamily: 'Georgia, serif' }}
          >
            Česta pitanja i jasni odgovori
          </h2>
        </FadeIn>
        {LANDING_FAQS.map((faq, i) => (
          <FadeIn key={faq.q} delay={i * 0.04}>
            <FAQItem q={faq.q} a={faq.a} />
          </FadeIn>
        ))}
      </section>

      {/* KOMPAKTNI BLOG BLOK (SEO & AEO VODIČI ISPOD FAQ) */}
      <section
        id="blog"
        aria-label="Blog i SEO vodiči"
        className="max-w-6xl mx-auto px-4 sm:px-6 py-16 border-t border-white/10"
      >
        <FadeIn>
          <div className="flex justify-between items-end flex-wrap gap-4 mb-8">
            <div>
              <p className="text-xs uppercase tracking-widest text-[#d4af37] font-semibold mb-2">
                Blog i vodiči
              </p>
              <h2
                className="text-2xl sm:text-3xl font-bold text-[#f5f0e8] m-0"
                style={{ fontFamily: 'Georgia, serif' }}
              >
                Savjeti za više termina i bolju vidljivost
              </h2>
            </div>
            <Link
              href="/blog"
              className="text-sm font-semibold text-[#d4af37] hover:underline whitespace-nowrap"
            >
              Otvori sve članke →
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {getFeaturedBlogPosts(3).map((post) => (
              <Link
                key={post.slug}
                href={`/blog/${post.slug}`}
                className="bg-[#111111] border border-white/10 rounded-2xl p-6 hover:border-[#d4af37]/40 transition-colors flex flex-col justify-between gap-4"
              >
                <div>
                  <div className="text-xs text-[#f5f0e8]/55 mb-2.5">
                    <span className="text-[#d4af37]">{post.category}</span>
                    <span aria-hidden="true"> · </span>
                    <span>{post.readingTime}</span>
                  </div>
                  <h3
                    className="text-lg font-bold text-[#f5f0e8] leading-snug mb-2.5"
                    style={{ fontFamily: 'Georgia, serif' }}
                  >
                    {post.title}
                  </h3>
                  <p className="text-sm text-[#f5f0e8]/60 leading-relaxed m-0">
                    {post.metaDescription}
                  </p>
                </div>
                <span className="text-sm font-semibold text-[#d4af37]">
                  Pročitaj vodič →
                </span>
              </Link>
            ))}
          </div>
        </FadeIn>
      </section>

      {/* 09. ZAVRŠNI POZIV NA AKCIJU + KONTAKT */}
      <section id="kontakt" className="py-20 px-4 sm:px-6 bg-white/[0.02] border-t border-white/10">
        <div className="max-w-5xl mx-auto space-y-16">
          {/* Snažan CTA baner */}
          <div
            className="rounded-3xl p-8 sm:p-12 text-center border border-[#D4AF37]/30"
            style={{
              background: 'linear-gradient(145deg, rgba(32,24,6,0.75), rgba(12,12,12,0.95))',
            }}
          >
            <p className="text-xs uppercase tracking-widest text-[#d4af37] font-semibold mb-3">
              Tvoj sljedeći korak
            </p>
            <h2
              className="text-3xl sm:text-5xl font-bold text-[#F5F5F5] leading-tight mb-4 max-w-3xl mx-auto"
              style={{ fontFamily: 'Georgia, serif', textWrap: 'balance' }}
            >
              Tvoj biznis zaslužuje izlog koji radi i kad odmaraš
            </h2>
            <p className="text-sm sm:text-base text-[#f5f0e8]/75 max-w-xl mx-auto mb-8 leading-relaxed">
              Isprobaj Tvoj Izlog 14 dana besplatno bez kartice. Podesi usluge za 5 minuta i prepusti zakazivanje sistemu.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3">
              <Link
                href="/registracija"
                className="w-full sm:w-auto min-h-[48px] px-7 inline-flex items-center justify-center gap-2 rounded-xl text-sm font-bold bg-[#D4AF37] hover:bg-[#E8C95A] hover:-translate-y-0.5 text-[#080808] shadow-[0_8px_25px_rgba(212,175,55,0.22)] transition-all"
              >
                Kreiraj svoj izlog besplatno
                <span aria-hidden="true">→</span>
              </Link>
              <Link
                href="/demo"
                className="w-full sm:w-auto min-h-[48px] px-7 inline-flex items-center justify-center gap-2 rounded-xl text-sm font-bold border border-[#D4AF37]/50 text-[#F5F5F5] bg-[#080808]/65 hover:border-[#D4AF37] transition-colors"
              >
                Pogledaj demo uživo
              </Link>
            </div>
          </div>

          {/* Kontakt i konsultacija forma odmah ispod */}
          <div className="max-w-2xl mx-auto text-center">
            <p className="text-xs uppercase tracking-widest text-[#d4af37] font-semibold mb-3">
              Kontakt i konsultacija
            </p>
            <h3
              className="text-2xl sm:text-3xl font-bold text-[#f5f0e8] mb-3"
              style={{ fontFamily: 'Georgia, serif' }}
            >
              Imaš pitanje ili želiš konsultaciju?
            </h3>
            <p className="text-sm sm:text-base text-[#f5f0e8]/60 leading-relaxed mb-8">
              Javi nam se — odgovaramo u roku od 24h. Za detaljnu prezentaciju možeš zakazati i konsultaciju.
            </p>
            <ContactForm />
          </div>
        </div>
      </section>

      {/* 10. FOOTER */}
      <footer className="border-t border-white/10 py-8 px-4 sm:px-6">
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row justify-between items-center gap-4">
          <BrandLogo variant="compact" />
          <div className="flex items-center gap-4 flex-wrap justify-center sm:justify-end">
            <a href="#o-nama" className="text-sm text-[#f5f0e8]/55 hover:text-[#d4af37] transition-colors">
              O nama
            </a>
            <span className="text-[#f5f0e8]/20" aria-hidden="true">·</span>
            <a href="#kako-funkcionise" className="text-sm text-[#f5f0e8]/55 hover:text-[#d4af37] transition-colors">
              Kako funkcioniše
            </a>
            <span className="text-[#f5f0e8]/20" aria-hidden="true">·</span>
            <a href="#cijene" className="text-sm text-[#f5f0e8]/55 hover:text-[#d4af37] transition-colors">
              Cijene
            </a>
            <span className="text-[#f5f0e8]/20" aria-hidden="true">·</span>
            <FooterLink href="/blog">Blog</FooterLink>
            <span className="text-[#f5f0e8]/20" aria-hidden="true">·</span>
            <FooterLink href="/demo">Demo</FooterLink>
            <span className="text-[#f5f0e8]/20" aria-hidden="true">·</span>
            <FooterLink href="/terms">Uslovi korištenja</FooterLink>
            <span className="text-[#f5f0e8]/20" aria-hidden="true">·</span>
            <FooterLink href="/privacy">Privatnost</FooterLink>
            <span className="text-[#f5f0e8]/20" aria-hidden="true">·</span>
            <CookieSettingsTrigger />
            <span className="text-[#f5f0e8]/35 text-xs">
              © {new Date().getFullYear()} Tvoj Izlog. Sva prava zadržana.
            </span>
          </div>
        </div>
      </footer>
    </div>
  )
}
