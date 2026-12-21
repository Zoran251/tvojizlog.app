'use client'

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import {
  generateSubmissionId,
  getQuestionsForRole,
  OTHER_OPTION_LABEL,
  ROLE_LABELS,
  validateExactPriceAgainstRange,
  type ContactInterest,
  type SurveyRole,
} from '@/lib/survey'

const LETTERS = 'ABCDEFGHIJKLMN'

export function PilotSurveyForm() {
  const [role, setRole] = useState<SurveyRole | null>(null)
  const [answers, setAnswers] = useState<Record<string, string | string[]>>({})
  const [exactPrice, setExactPrice] = useState('')
  const [contactInterest, setContactInterest] = useState<ContactInterest | null>(null)
  const [salonName, setSalonName] = useState('')
  const [contactEmail, setContactEmail] = useState('')
  const [contactPhone, setContactPhone] = useState('')
  const [consentContact, setConsentContact] = useState(false)
  const [consentMarketing, setConsentMarketing] = useState(false)
  const [website, setWebsite] = useState('') // honeypot

  // Kontroliše koliko je koraka otkriveno (0..questions.length = pitanja, questions.length = kontakt)
  const [unlockedStep, setUnlockedStep] = useState(0)
  const [activeStep, setActiveStep] = useState(0)

  const [submissionId, setSubmissionId] = useState<string>(() => generateSubmissionId())
  const submitLockRef = useRef(false)
  const scrollTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const stepRefs = useRef<Array<HTMLElement | null>>([])
  const heroRoleRef = useRef<HTMLElement | null>(null)
  const exactPriceBlockRef = useRef<HTMLDivElement | null>(null)
  const contactDetailsRef = useRef<HTMLDivElement | null>(null)
  const submitBarRef = useRef<HTMLDivElement | null>(null)
  const otherInputRefs = useRef<Record<string, HTMLInputElement | null>>({})

  const [submitting, setSubmitting] = useState(false)
  const [errorMessage, setErrorMessage] = useState('')
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const [submitted, setSubmitted] = useState(false)
  const [wasDuplicate, setWasDuplicate] = useState(false)

  const questions = useMemo(() => (role ? getQuestionsForRole(role) : []), [role])
  const totalSteps = role ? questions.length + 1 : 0 // 4 pitanja + kontakt korak

  const selectedPriceRange =
    role === 'owner' && typeof answers.q4_pricing === 'string' ? answers.q4_pricing : undefined

  const livePriceValidationError = useMemo(() => {
    if (role !== 'owner' || !exactPrice.trim()) return null
    const parsed = Number(exactPrice.trim().replace(',', '.'))
    if (!Number.isFinite(parsed)) return 'Unesite ispravan broj u KM.'
    return validateExactPriceAgainstRange(selectedPriceRange, parsed)
  }, [role, exactPrice, selectedPriceRange])

  useEffect(() => {
    return () => {
      if (scrollTimerRef.current) clearTimeout(scrollTimerRef.current)
    }
  }, [])

  const scrollToElement = useCallback((el: HTMLElement | null, delayMs = 260) => {
    if (scrollTimerRef.current) clearTimeout(scrollTimerRef.current)
    scrollTimerRef.current = setTimeout(() => {
      el?.scrollIntoView({ behavior: 'smooth', block: 'center' })
    }, delayMs)
  }, [])

  const advanceToStep = useCallback(
    (nextStepIndex: number, delayMs = 280) => {
      setUnlockedStep((prev) => Math.max(prev, nextStepIndex))
      setActiveStep(nextStepIndex)
      if (scrollTimerRef.current) clearTimeout(scrollTimerRef.current)
      scrollTimerRef.current = setTimeout(() => {
        const el = stepRefs.current[nextStepIndex]
        if (el) {
          el.scrollIntoView({ behavior: 'smooth', block: 'start' })
        }
      }, delayMs)
    },
    [],
  )

  const selectRole = (nextRole: SurveyRole) => {
    setRole(nextRole)
    setAnswers({})
    setExactPrice('')
    setContactInterest(null)
    setSalonName('')
    setContactEmail('')
    setContactPhone('')
    setConsentContact(false)
    setConsentMarketing(false)
    setUnlockedStep(0)
    setActiveStep(0)
    setErrorMessage('')
    setFieldErrors({})
    setSubmissionId(generateSubmissionId())

    // Odmah automatski prebaci i skroluj na prvo pitanje
    if (scrollTimerRef.current) clearTimeout(scrollTimerRef.current)
    scrollTimerRef.current = setTimeout(() => {
      stepRefs.current[0]?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }, 240)
  }

  const handleSingleChange = (stepIndex: number, questionId: string, option: string, hasExactPrice?: boolean) => {
    setAnswers((prev) => {
      const next: Record<string, string | string[]> = { ...prev, [questionId]: option }
      if (option !== OTHER_OPTION_LABEL) {
        delete next[`${questionId}_other`]
      }
      return next
    })
    setFieldErrors((prev) => {
      const next = { ...prev }
      delete next[`answers.${questionId}`]
      delete next[`answers.${questionId}_other`]
      if (questionId === 'q4_pricing') delete next.exact_monthly_price_km
      return next
    })
    setErrorMessage('')
    setActiveStep(stepIndex)

    if (option === OTHER_OPTION_LABEL) {
      // Fokusiraj polje „Nešto drugo“ bez preskakanja
      setTimeout(() => {
        otherInputRefs.current[questionId]?.focus({ preventScroll: true })
        otherInputRefs.current[questionId]?.scrollIntoView({ behavior: 'smooth', block: 'center' })
      }, 120)
      return
    }

    if (hasExactPrice) {
      // Na pitanju o cijeni nježno otkrij opciono KM polje i skroluj do njega
      scrollToElement(exactPriceBlockRef.current, 240)
      return
    }

    // Automatski pređi i skroluj na sljedeće pitanje
    advanceToStep(stepIndex + 1, 290)
  }

  const handleMultiToggle = (stepIndex: number, questionId: string, option: string, maxSelect?: number) => {
    setActiveStep(stepIndex)
    setAnswers((prev) => {
      const current = Array.isArray(prev[questionId]) ? (prev[questionId] as string[]) : []
      const exists = current.includes(option)
      if (exists) {
        const updated = current.filter((item) => item !== option)
        const next: Record<string, string | string[]> = { ...prev, [questionId]: updated }
        if (option === OTHER_OPTION_LABEL) {
          delete next[`${questionId}_other`]
        }
        return next
      }
      if (maxSelect && current.length >= maxSelect) {
        setFieldErrors((errPrev) => ({
          ...errPrev,
          [`answers.${questionId}`]: `Možete izabrati najviše ${maxSelect} odgovora.`,
        }))
        return prev
      }
      setFieldErrors((errPrev) => {
        const nextErr = { ...errPrev }
        delete nextErr[`answers.${questionId}`]
        return nextErr
      })
      if (option === OTHER_OPTION_LABEL) {
        setTimeout(() => {
          otherInputRefs.current[questionId]?.focus({ preventScroll: true })
          otherInputRefs.current[questionId]?.scrollIntoView({ behavior: 'smooth', block: 'center' })
        }, 120)
      }
      return { ...prev, [questionId]: [...current, option] }
    })
    setErrorMessage('')
  }

  const handleOtherText = (questionId: string, value: string) => {
    setAnswers((prev) => ({ ...prev, [`${questionId}_other`]: value }))
    setFieldErrors((prev) => {
      const next = { ...prev }
      delete next[`answers.${questionId}_other`]
      return next
    })
  }

  const handleContinueFromStep = (stepIndex: number) => {
    const q = questions[stepIndex]
    if (!q) return
    const raw = answers[q.id]

    if (q.type === 'single') {
      if (typeof raw !== 'string' || !raw) {
        setFieldErrors((prev) => ({ ...prev, [`answers.${q.id}`]: `Molimo odgovorite na pitanje ${q.number}.` }))
        return
      }
      if (q.hasOther && raw === OTHER_OPTION_LABEL) {
        const other = typeof answers[`${q.id}_other`] === 'string' ? (answers[`${q.id}_other`] as string).trim() : ''
        if (other.length < 2) {
          setFieldErrors((prev) => ({
            ...prev,
            [`answers.${q.id}_other`]: `Molimo kratko opišite „Nešto drugo“ u pitanju ${q.number}.`,
          }))
          otherInputRefs.current[q.id]?.focus()
          return
        }
      }
      if (q.hasExactPrice && exactPrice.trim()) {
        const parsed = Number(exactPrice.trim().replace(',', '.'))
        const err = !Number.isFinite(parsed)
          ? 'Unesite ispravan broj u KM.'
          : validateExactPriceAgainstRange(raw, parsed)
        if (err) {
          setFieldErrors((prev) => ({ ...prev, exact_monthly_price_km: err }))
          return
        }
      }
    } else {
      const list = Array.isArray(raw) ? raw : []
      if (list.length === 0) {
        setFieldErrors((prev) => ({
          ...prev,
          [`answers.${q.id}`]: `Izaberite barem jedan odgovor na pitanje ${q.number}.`,
        }))
        return
      }
      if (q.hasOther && list.includes(OTHER_OPTION_LABEL)) {
        const other = typeof answers[`${q.id}_other`] === 'string' ? (answers[`${q.id}_other`] as string).trim() : ''
        if (other.length < 2) {
          setFieldErrors((prev) => ({
            ...prev,
            [`answers.${q.id}_other`]: `Molimo kratko opišite „Nešto drugo“ u pitanju ${q.number}.`,
          }))
          otherInputRefs.current[q.id]?.focus()
          return
        }
      }
    }

    setErrorMessage('')
    advanceToStep(stepIndex + 1, 140)
  }

  const handleContactInterestChange = (value: ContactInterest) => {
    setContactInterest(value)
    setActiveStep(questions.length)
    if (value === 'none') {
      setConsentContact(false)
      setConsentMarketing(false)
      scrollToElement(submitBarRef.current, 240)
    } else {
      scrollToElement(contactDetailsRef.current, 240)
    }
    setFieldErrors((prev) => {
      const next = { ...prev }
      delete next.contact_interest
      delete next.contact_email
      delete next.salon_name
      delete next.contact_phone
      delete next.consent_contact
      return next
    })
    setErrorMessage('')
  }

  const validateClient = (): boolean => {
    if (!role) return false
    const nextErrors: Record<string, string> = {}

    for (const q of questions) {
      const raw = answers[q.id]
      if (q.type === 'single') {
        if (typeof raw !== 'string' || !raw) {
          nextErrors[`answers.${q.id}`] = `Molimo odgovorite na pitanje ${q.number}.`
        } else if (q.hasOther && raw === OTHER_OPTION_LABEL) {
          const other = typeof answers[`${q.id}_other`] === 'string' ? (answers[`${q.id}_other`] as string).trim() : ''
          if (other.length < 2) {
            nextErrors[`answers.${q.id}_other`] = `Molimo kratko opišite „Nešto drugo“ u pitanju ${q.number}.`
          }
        }
      } else {
        const list = Array.isArray(raw) ? raw : []
        if (list.length === 0) {
          nextErrors[`answers.${q.id}`] = `Izaberite barem jedan odgovor na pitanje ${q.number}.`
        } else if (q.maxSelect && list.length > q.maxSelect) {
          nextErrors[`answers.${q.id}`] = `Možete izabrati najviše ${q.maxSelect} odgovora.`
        } else if (q.hasOther && list.includes(OTHER_OPTION_LABEL)) {
          const other = typeof answers[`${q.id}_other`] === 'string' ? (answers[`${q.id}_other`] as string).trim() : ''
          if (other.length < 2) {
            nextErrors[`answers.${q.id}_other`] = `Molimo kratko opišite „Nešto drugo“ u pitanju ${q.number}.`
          }
        }
      }
    }

    if (role === 'owner' && exactPrice.trim()) {
      const parsed = Number(exactPrice.trim().replace(',', '.'))
      if (!Number.isFinite(parsed)) {
        nextErrors.exact_monthly_price_km = 'Unesite ispravan broj u KM.'
      } else {
        const priceErr = validateExactPriceAgainstRange(selectedPriceRange, parsed)
        if (priceErr) nextErrors.exact_monthly_price_km = priceErr
      }
    }

    const effectiveInterest = contactInterest ?? 'none'
    if (contactInterest === null) {
      nextErrors.contact_interest = 'Izaberite jednu opciju za kontakt.'
    } else if (effectiveInterest !== 'none') {
      const email = contactEmail.trim()
      if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        nextErrors.contact_email = 'Unesite ispravnu email adresu.'
      }
      if (role === 'owner') {
        if (salonName.trim().length < 2) {
          nextErrors.salon_name = 'Unesite naziv salona (najmanje 2 znaka).'
        }
        const phone = contactPhone.trim()
        if (phone && (phone.length < 6 || !/^[+\d\s()/-]{6,40}$/.test(phone))) {
          nextErrors.contact_phone = 'Unesite ispravan broj telefona ili ostavite polje praznim.'
        }
      }
      if (!consentContact) {
        nextErrors.consent_contact = 'Morate potvrditi saglasnost za kontakt kako bismo vam se javili.'
      }
    }

    setFieldErrors(nextErrors)
    const keys = Object.keys(nextErrors)
    if (keys.length > 0) {
      setErrorMessage(nextErrors[keys[0]])
      // Skroluj na prvo pitanje sa greškom
      const firstKey = keys[0]
      if (firstKey.startsWith('answers.')) {
        const qId = firstKey.split('.')[1]?.replace(/_other$/, '')
        const idx = questions.findIndex((q) => q.id === qId)
        if (idx >= 0) advanceToStep(idx, 100)
      }
      return false
    }
    return true
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!role || submitLockRef.current || submitting) return

    if (!validateClient()) return

    submitLockRef.current = true
    setSubmitting(true)
    setErrorMessage('')

    const effectiveInterest: ContactInterest = contactInterest ?? 'none'

    try {
      const normalizedPrice =
        role === 'owner' && exactPrice.trim()
          ? Number(exactPrice.trim().replace(',', '.'))
          : null

      const res = await fetch('/api/anketa', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          submission_id: submissionId,
          role,
          answers,
          exact_monthly_price_km: normalizedPrice,
          contact_interest: effectiveInterest,
          salon_name: effectiveInterest !== 'none' && role === 'owner' ? salonName.trim() : null,
          contact_email: effectiveInterest !== 'none' ? contactEmail.trim() : null,
          contact_phone:
            effectiveInterest !== 'none' && role === 'owner' && contactPhone.trim()
              ? contactPhone.trim()
              : null,
          consent_contact: effectiveInterest !== 'none' ? consentContact : false,
          consent_marketing: effectiveInterest !== 'none' ? consentMarketing : false,
          website,
        }),
      })

      const json = (await res.json().catch(() => ({}))) as {
        ok?: boolean
        duplicate?: boolean
        error?: string
        fieldErrors?: Record<string, string>
      }

      if (!res.ok || !json.ok) {
        if (json.fieldErrors) setFieldErrors(json.fieldErrors)
        setErrorMessage(json.error || 'Slanje ankete nije uspjelo. Pokušajte ponovo.')
        return
      }

      setWasDuplicate(Boolean(json.duplicate))
      setSubmitted(true)
      window.scrollTo({ top: 0, behavior: 'smooth' })
    } catch {
      setErrorMessage('Došlo je do greške u komunikaciji sa serverom. Pokušajte ponovo.')
    } finally {
      setSubmitting(false)
      submitLockRef.current = false
    }
  }

  const resetForNewResponse = () => {
    setRole(null)
    setAnswers({})
    setExactPrice('')
    setContactInterest(null)
    setSalonName('')
    setContactEmail('')
    setContactPhone('')
    setConsentContact(false)
    setConsentMarketing(false)
    setWebsite('')
    setUnlockedStep(0)
    setActiveStep(0)
    setFieldErrors({})
    setErrorMessage('')
    setSubmitted(false)
    setWasDuplicate(false)
    setSubmissionId(generateSubmissionId())
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const progressPercent = useMemo(() => {
    if (!role || totalSteps === 0) return 0
    const completed = Math.min(totalSteps, unlockedStep + (contactInterest !== null ? 1 : 0))
    return Math.round((completed / totalSteps) * 100)
  }, [role, totalSteps, unlockedStep, contactInterest])

  if (submitted) {
    return (
      <section className="min-h-[75vh] flex items-center justify-center px-4 py-16">
        <div className="w-full max-w-2xl bg-[#111111] border border-[#d4af37]/30 rounded-3xl p-8 sm:p-14 text-center shadow-[0_24px_80px_rgba(0,0,0,0.45)]">
          <div className="w-16 h-16 mx-auto mb-6 rounded-full bg-[#d4af37]/12 border border-[#d4af37]/45 flex items-center justify-center text-[#d4af37] text-2xl">
            ✓
          </div>
          <p className="text-xs uppercase tracking-[0.2em] text-[#d4af37] font-semibold mb-3">
            Odgovor je sačuvan
          </p>
          <h2
            className="text-3xl sm:text-4xl font-bold text-[#f5f0e8] leading-tight mb-4"
            style={{ fontFamily: 'Georgia, serif' }}
          >
            Hvala vam na izdvojenom vremenu!
          </h2>
          <p className="text-base text-[#f5f0e8]/80 max-w-lg mx-auto leading-relaxed mb-2">
            Vaše iskustvo. Naše znanje. Zajednički napredak.
          </p>
          <p className="text-sm text-[#d4af37] font-medium mb-8">
            Ovog puta, zajedno smo jači!
          </p>
          {wasDuplicate && (
            <p className="text-xs text-[#f5f0e8]/55 mb-6">
              Vaš odgovor je već uspješno evidentiran.
            </p>
          )}
          <div className="flex flex-wrap items-center justify-center gap-3">
            <Link
              href="/"
              className="min-h-[48px] px-7 inline-flex items-center justify-center rounded-xl bg-[#d4af37] hover:bg-[#e8c95a] text-[#0a0a0a] text-sm font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d4af37]"
            >
              ← Nazad na početnu stranicu
            </Link>
            <button
              type="button"
              onClick={resetForNewResponse}
              className="min-h-[48px] px-7 inline-flex items-center justify-center rounded-xl border border-[#d4af37]/35 bg-[#161616] text-[#f5f0e8]/85 hover:border-[#d4af37] text-sm font-medium transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d4af37]"
            >
              Popuni drugu anketu
            </button>
          </div>
        </div>
      </section>
    )
  }

  return (
    <div className="w-full">
      {/* Ljepljiva traka napretka — pojavljuje se čim korisnik izabere ulogu */}
      {role && (
        <div className="sticky top-[68px] z-30 bg-[#0a0a0a]/95 backdrop-blur-md border-b border-white/10">
          <div className="h-[2px] w-full bg-white/5">
            <div
              className="h-full bg-[#d4af37] transition-all duration-500 ease-out"
              style={{ width: `${Math.max(8, progressPercent)}%` }}
            />
          </div>
          <div className="max-w-3xl mx-auto px-4 sm:px-6 h-11 flex items-center justify-between gap-4 text-xs">
            <span className="text-[#f5f0e8]/75 truncate">
              <span className="text-[#d4af37] font-semibold mr-2 tabular-nums">
                {Math.min(activeStep + 1, totalSteps)} / {totalSteps}
              </span>
              {ROLE_LABELS[role]}
            </span>
            <button
              type="button"
              onClick={() => {
                heroRoleRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })
              }}
              className="text-[#f5f0e8]/55 hover:text-[#d4af37] transition-colors whitespace-nowrap cursor-pointer"
            >
              Promijeni ulogu
            </button>
          </div>
        </div>
      )}

      {/* LANDING HERO SEKCIJA SA IZBOROM ULOGE */}
      <section
        ref={heroRoleRef}
        className="relative overflow-hidden border-b border-white/10"
      >
        {/* Diskretni topli zlatni ambijent bez kiča */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'radial-gradient(ellipse 65% 50% at 50% 0%, rgba(212,175,55,0.14), rgba(10,10,10,0) 70%)',
          }}
        />

        <div className="relative max-w-4xl mx-auto px-4 sm:px-6 pt-16 sm:pt-24 pb-16 sm:pb-24 text-center">
          <p className="text-xs uppercase tracking-[0.24em] text-[#d4af37] font-semibold mb-5">
            Pilot-faza · Tvoj Izlog
          </p>

          <h1
            className="text-4xl sm:text-6xl font-bold text-[#f5f0e8] leading-[1.08] tracking-tight mb-6 max-w-3xl mx-auto"
            style={{ fontFamily: 'Georgia, serif', textWrap: 'balance' }}
          >
            Vaše iskustvo oblikuje budućnost poslovanja!
          </h1>

          <p className="text-base sm:text-lg text-[#f5f0e8]/72 leading-relaxed max-w-2xl mx-auto mb-8">
            Želimo da razumemo svakodnevne izazove vlasnika salona i potrebe klijenata kako
            bismo razvijali digitalna rešenja prema stvarnim potrebama.
          </p>

          <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-xs sm:text-sm text-[#f5f0e8]/55 mb-12">
            <span>Trajanje: približno 2 minuta</span>
            <span className="text-[#d4af37]/50" aria-hidden="true">·</span>
            <span>Anonimna bez ostavljanja kontakta</span>
            <span className="text-[#d4af37]/50" aria-hidden="true">·</span>
            <span>Dobrovoljno učešće</span>
          </div>

          <div className="max-w-3xl mx-auto">
            <p className="text-xs uppercase tracking-[0.2em] text-[#f5f0e8]/55 mb-4">
              Odaberite ulogu za početak — automatski vas vodimo dalje
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-left">
              <button
                type="button"
                onClick={() => selectRole('owner')}
                aria-pressed={role === 'owner'}
                className={`group p-6 sm:p-8 rounded-2xl border transition-all duration-200 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d4af37] ${
                  role === 'owner'
                    ? 'bg-[#d4af37]/12 border-[#d4af37] shadow-[0_12px_40px_rgba(212,175,55,0.12)]'
                    : 'bg-[#111111]/90 border-white/12 hover:border-[#d4af37]/60 hover:bg-[#161616]'
                }`}
              >
                <div className="flex items-center justify-between mb-3">
                  <span className="text-[11px] uppercase tracking-[0.18em] text-[#d4af37] font-semibold">
                    Opcija A
                  </span>
                  <span
                    className={`w-6 h-6 rounded-full border flex items-center justify-center text-xs transition-colors ${
                      role === 'owner'
                        ? 'bg-[#d4af37] border-[#d4af37] text-[#0a0a0a] font-bold'
                        : 'border-white/25 text-[#f5f0e8]/45 group-hover:border-[#d4af37]/70 group-hover:text-[#d4af37]'
                    }`}
                  >
                    {role === 'owner' ? '✓' : '→'}
                  </span>
                </div>
                <div
                  className="text-xl font-bold text-[#f5f0e8] mb-2"
                  style={{ fontFamily: 'Georgia, serif' }}
                >
                  Vlasnik salona / biznisa
                </div>
                <p className="text-sm text-[#f5f0e8]/62 leading-relaxed">
                  Organizacija termina, izazovi u poslovanju, idealan digitalni alat i očekivana cijena.
                </p>
              </button>

              <button
                type="button"
                onClick={() => selectRole('customer')}
                aria-pressed={role === 'customer'}
                className={`group p-6 sm:p-8 rounded-2xl border transition-all duration-200 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d4af37] ${
                  role === 'customer'
                    ? 'bg-[#d4af37]/12 border-[#d4af37] shadow-[0_12px_40px_rgba(212,175,55,0.12)]'
                    : 'bg-[#111111]/90 border-white/12 hover:border-[#d4af37]/60 hover:bg-[#161616]'
                }`}
              >
                <div className="flex items-center justify-between mb-3">
                  <span className="text-[11px] uppercase tracking-[0.18em] text-[#d4af37] font-semibold">
                    Opcija B
                  </span>
                  <span
                    className={`w-6 h-6 rounded-full border flex items-center justify-center text-xs transition-colors ${
                      role === 'customer'
                        ? 'bg-[#d4af37] border-[#d4af37] text-[#0a0a0a] font-bold'
                        : 'border-white/25 text-[#f5f0e8]/45 group-hover:border-[#d4af37]/70 group-hover:text-[#d4af37]'
                    }`}
                  >
                    {role === 'customer' ? '✓' : '→'}
                  </span>
                </div>
                <div
                  className="text-xl font-bold text-[#f5f0e8] mb-2"
                  style={{ fontFamily: 'Georgia, serif' }}
                >
                  Klijent / korisnik usluga
                </div>
                <p className="text-sm text-[#f5f0e8]/62 leading-relaxed">
                  Pronalazak salona, način zakazivanja, najveće prepreke i željene funkcionalnosti.
                </p>
              </button>
            </div>
          </div>

          {!role && (
            <div className="mt-14 pt-10 border-t border-white/10 grid grid-cols-1 sm:grid-cols-3 gap-6 text-left max-w-3xl mx-auto">
              <div>
                <div className="text-xs text-[#d4af37] font-semibold tabular-nums mb-1.5">01</div>
                <div className="text-sm font-semibold text-[#f5f0e8] mb-1">Odaberete ulogu</div>
                <p className="text-xs text-[#f5f0e8]/55 leading-relaxed">
                  Automatski vas prebacujemo na 4 kratka pitanja prilagođena vama.
                </p>
              </div>
              <div>
                <div className="text-xs text-[#d4af37] font-semibold tabular-nums mb-1.5">02</div>
                <div className="text-sm font-semibold text-[#f5f0e8] mb-1">Brz odgovor</div>
                <p className="text-xs text-[#f5f0e8]/55 leading-relaxed">
                  Kod jednog izbora samo dodirnete opciju i idete dalje bez dodatnog klika.
                </p>
              </div>
              <div>
                <div className="text-xs text-[#d4af37] font-semibold tabular-nums mb-1.5">03</div>
                <div className="text-sm font-semibold text-[#f5f0e8] mb-1">Potpuna privatnost</div>
                <p className="text-xs text-[#f5f0e8]/55 leading-relaxed">
                  Bez naloga, bez IP adresa i bez obaveze ostavljanja kontakta.{' '}
                  <Link href="/privacy" className="text-[#d4af37] hover:underline">
                    Detalji
                  </Link>
                </p>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* KONVERZACIONI KORAK-PO-KORAK TOK SA AUTO-SKROLOM */}
      {role && (
        <form
          onSubmit={(e) => void handleSubmit(e)}
          noValidate
          className="max-w-3xl mx-auto px-4 sm:px-6 py-12 sm:py-16 space-y-8 sm:space-y-10"
        >
          {/* Honeypot polje */}
          <div className="hidden" aria-hidden="true">
            <label htmlFor="ti-website-field">Website</label>
            <input
              id="ti-website-field"
              type="text"
              tabIndex={-1}
              autoComplete="off"
              value={website}
              onChange={(e) => setWebsite(e.target.value)}
            />
          </div>

          {questions.map((q, idx) => {
            if (idx > unlockedStep) return null

            const isCurrent = activeStep === idx
            const qErr = fieldErrors[`answers.${q.id}`]
            const otherErr = fieldErrors[`answers.${q.id}_other`]
            const singleVal = typeof answers[q.id] === 'string' ? (answers[q.id] as string) : ''
            const multiVal = Array.isArray(answers[q.id]) ? (answers[q.id] as string[]) : []
            const showOtherInput =
              q.hasOther &&
              (q.type === 'single'
                ? singleVal === OTHER_OPTION_LABEL
                : multiVal.includes(OTHER_OPTION_LABEL))
            const showExactPriceBlock = q.hasExactPrice && Boolean(singleVal)
            const showContinueBtn =
              q.type === 'multi' ||
              (q.type === 'single' && singleVal === OTHER_OPTION_LABEL) ||
              showExactPriceBlock

            return (
              <fieldset
                key={q.id}
                ref={(el) => {
                  stepRefs.current[idx] = el
                }}
                onFocus={() => setActiveStep(idx)}
                className={`scroll-mt-[128px] bg-[#111111] rounded-3xl p-6 sm:p-10 m-0 border transition-all duration-300 ${
                  isCurrent
                    ? 'border-[#d4af37]/50 shadow-[0_20px_60px_rgba(0,0,0,0.45)] opacity-100'
                    : 'border-white/10 opacity-80 hover:opacity-100'
                }`}
              >
                <legend className="sr-only">
                  Pitanje {q.number}: {q.title}
                </legend>

                <div className="flex items-center justify-between gap-4 mb-4">
                  <span className="text-xs uppercase tracking-[0.2em] text-[#d4af37] font-semibold tabular-nums">
                    Pitanje {q.number} od {questions.length}
                  </span>
                  {q.type === 'multi' && q.maxSelect && (
                    <span className="text-xs text-[#f5f0e8]/60 tabular-nums">
                      Izabrano {multiVal.length} / {q.maxSelect}
                    </span>
                  )}
                </div>

                <h2
                  className="text-xl sm:text-2xl font-bold text-[#f5f0e8] leading-snug mb-2"
                  style={{ fontFamily: 'Georgia, serif' }}
                >
                  {q.title}
                </h2>

                {q.subtitle && (
                  <p className="text-sm text-[#f5f0e8]/68 leading-relaxed mb-2">{q.subtitle}</p>
                )}
                {q.helper && (
                  <p className="text-xs text-[#d4af37]/90 font-medium mb-5">{q.helper}</p>
                )}

                <div className="space-y-2.5 mt-5">
                  {q.options.map((opt, optIdx) => {
                    const checked = q.type === 'single' ? singleVal === opt : multiVal.includes(opt)
                    const disabled =
                      q.type === 'multi' &&
                      !checked &&
                      Boolean(q.maxSelect && multiVal.length >= q.maxSelect)
                    const letter = LETTERS[optIdx] || String(optIdx + 1)

                    return (
                      <label
                        key={opt}
                        className={`flex items-center gap-4 px-4 sm:px-5 py-3.5 sm:py-4 min-h-[54px] rounded-2xl border transition-all duration-150 ${
                          checked
                            ? 'bg-[#d4af37]/14 border-[#d4af37] text-[#f5f0e8] shadow-[0_0_0_1px_rgba(212,175,55,0.25)]'
                            : disabled
                              ? 'bg-[#161616]/45 border-white/5 text-[#f5f0e8]/35 cursor-not-allowed'
                              : 'bg-[#161616] border-white/10 text-[#f5f0e8]/88 hover:border-[#d4af37]/50 hover:bg-[#1a1a1a] cursor-pointer'
                        }`}
                      >
                        <input
                          type={q.type === 'single' ? 'radio' : 'checkbox'}
                          name={q.id}
                          checked={checked}
                          disabled={disabled}
                          onChange={() =>
                            q.type === 'single'
                              ? handleSingleChange(idx, q.id, opt, q.hasExactPrice)
                              : handleMultiToggle(idx, q.id, opt, q.maxSelect)
                          }
                          className="sr-only"
                        />
                        <span
                          aria-hidden="true"
                          className={`w-7 h-7 rounded-lg text-xs font-semibold flex items-center justify-center shrink-0 transition-colors ${
                            checked
                              ? 'bg-[#d4af37] text-[#0a0a0a]'
                              : 'bg-white/5 border border-white/15 text-[#f5f0e8]/60'
                          }`}
                        >
                          {checked ? '✓' : letter}
                        </span>
                        <span className="text-sm sm:text-[15px] leading-snug flex-1">{opt}</span>
                      </label>
                    )
                  })}
                </div>

                {showOtherInput && (
                  <div className="mt-5">
                    <label
                      htmlFor={`${q.id}_other`}
                      className="block text-xs text-[#f5f0e8]/75 mb-2"
                    >
                      Navedite detaljnije (Nešto drugo):
                    </label>
                    <input
                      ref={(el) => {
                        otherInputRefs.current[q.id] = el
                      }}
                      id={`${q.id}_other`}
                      type="text"
                      maxLength={300}
                      value={
                        typeof answers[`${q.id}_other`] === 'string'
                          ? (answers[`${q.id}_other`] as string)
                          : ''
                      }
                      onChange={(e) => handleOtherText(q.id, e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault()
                          handleContinueFromStep(idx)
                        }
                      }}
                      placeholder="Upišite svoj odgovor..."
                      className="w-full min-h-[48px] px-4 py-3 rounded-xl bg-[#161616] border border-[#d4af37]/40 text-sm text-[#f5f0e8] placeholder:text-[#f5f0e8]/35 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d4af37]"
                    />
                    {otherErr && <p className="text-xs text-[#ff6b6b] mt-2">{otherErr}</p>}
                  </div>
                )}

                {showExactPriceBlock && (
                  <div
                    ref={exactPriceBlockRef}
                    className="mt-6 pt-5 border-t border-white/10"
                  >
                    <label
                      htmlFor="exact_monthly_price_km"
                      className="block text-sm text-[#f5f0e8]/85 mb-2.5"
                    >
                      Opciono: Navedite tačan iznos koji smatrate opravdanim (KM mesečno):
                    </label>
                    <div className="flex items-center gap-3 max-w-xs">
                      <input
                        id="exact_monthly_price_km"
                        type="number"
                        inputMode="decimal"
                        min={0}
                        max={1000}
                        step="0.5"
                        value={exactPrice}
                        onChange={(e) => {
                          setExactPrice(e.target.value)
                          setFieldErrors((prev) => {
                            const next = { ...prev }
                            delete next.exact_monthly_price_km
                            return next
                          })
                        }}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault()
                            handleContinueFromStep(idx)
                          }
                        }}
                        placeholder="npr. 35"
                        className="w-full min-h-[48px] px-4 py-3 rounded-xl bg-[#161616] border border-white/15 text-sm text-[#f5f0e8] tabular-nums placeholder:text-[#f5f0e8]/35 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d4af37]"
                      />
                      <span className="text-sm text-[#f5f0e8]/60 whitespace-nowrap">
                        KM / mjesečno
                      </span>
                    </div>
                    {(fieldErrors.exact_monthly_price_km || livePriceValidationError) && (
                      <p className="text-xs text-[#ff6b6b] mt-2" role="alert">
                        {fieldErrors.exact_monthly_price_km || livePriceValidationError}
                      </p>
                    )}
                  </div>
                )}

                {qErr && (
                  <p className="text-xs text-[#ff6b6b] mt-4" role="alert">
                    {qErr}
                  </p>
                )}

                {showContinueBtn && (
                  <div className="mt-6 flex items-center justify-between gap-4 pt-4 border-t border-white/5">
                    <span className="text-xs text-[#f5f0e8]/45">
                      {q.type === 'multi'
                        ? 'Kada završite izbor, kliknite Nastavi.'
                        : q.hasExactPrice
                          ? 'Možete preskočiti tačan iznos i nastaviti.'
                          : 'Potvrdite unos za nastavak.'}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleContinueFromStep(idx)}
                      className="min-h-[46px] px-6 rounded-xl bg-[#d4af37] hover:bg-[#e8c95a] text-[#0a0a0a] text-sm font-bold transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d4af37]"
                    >
                      Nastavi →
                    </button>
                  </div>
                )}
              </fieldset>
            )
          })}

          {/* ZAVRŠNI KORAK: DOBROVOLJNI KONTAKT */}
          {unlockedStep >= questions.length && (
            <fieldset
              ref={(el) => {
                stepRefs.current[questions.length] = el
              }}
              onFocus={() => setActiveStep(questions.length)}
              className="scroll-mt-[128px] bg-[#111111] border border-[#d4af37]/45 rounded-3xl p-6 sm:p-10 m-0 shadow-[0_20px_60px_rgba(0,0,0,0.45)]"
            >
              <legend className="sr-only">Želite li da ostanemo u kontaktu?</legend>
              <p className="text-xs uppercase tracking-[0.2em] text-[#d4af37] font-semibold mb-3">
                Završni korak
              </p>
              <h2
                className="text-xl sm:text-2xl font-bold text-[#f5f0e8] leading-snug mb-2"
                style={{ fontFamily: 'Georgia, serif' }}
              >
                Želite li da ostanemo u kontaktu?
              </h2>
              <p className="text-sm text-[#f5f0e8]/70 leading-relaxed mb-5">
                {role === 'owner'
                  ? 'Ukoliko želite da saznate više o platformi Tvoj Izlog ili učestvujete u pilot-testiranju, možete dobrovoljno ostaviti kontakt podatke.'
                  : 'Ukoliko želite da saznate kada platforma bude dostupna i dobijete informacije, možete dobrovoljno ostaviti email adresu.'}
              </p>

              <div className="space-y-2.5">
                {(role === 'owner'
                  ? [
                      { value: 'info' as const, label: 'Da, želim više informacija.' },
                      { value: 'pilot' as const, label: 'Da, zainteresovan/a sam za pilot-testiranje.' },
                      { value: 'none' as const, label: 'Ne, želim samo da doprinesem istraživanju.' },
                    ]
                  : [
                      { value: 'info' as const, label: 'Da, želim informacije.' },
                      { value: 'none' as const, label: 'Ne, želim samo da doprinesem istraživanju.' },
                    ]
                ).map((opt, idx) => {
                  const checked = contactInterest === opt.value
                  return (
                    <label
                      key={opt.value}
                      className={`flex items-center gap-4 px-4 sm:px-5 py-3.5 sm:py-4 min-h-[54px] rounded-2xl border transition-all cursor-pointer ${
                        checked
                          ? 'bg-[#d4af37]/14 border-[#d4af37] text-[#f5f0e8]'
                          : 'bg-[#161616] border-white/10 text-[#f5f0e8]/88 hover:border-[#d4af37]/50'
                      }`}
                    >
                      <input
                        type="radio"
                        name="contact_interest"
                        checked={checked}
                        onChange={() => handleContactInterestChange(opt.value)}
                        className="sr-only"
                      />
                      <span
                        aria-hidden="true"
                        className={`w-7 h-7 rounded-lg text-xs font-semibold flex items-center justify-center shrink-0 transition-colors ${
                          checked
                            ? 'bg-[#d4af37] text-[#0a0a0a]'
                            : 'bg-white/5 border border-white/15 text-[#f5f0e8]/60'
                        }`}
                      >
                        {checked ? '✓' : LETTERS[idx]}
                      </span>
                      <span className="text-sm sm:text-[15px]">{opt.label}</span>
                    </label>
                  )
                })}
              </div>

              {fieldErrors.contact_interest && (
                <p className="text-xs text-[#ff6b6b] mt-3" role="alert">
                  {fieldErrors.contact_interest}
                </p>
              )}

              {contactInterest !== null && contactInterest !== 'none' && (
                <div
                  ref={contactDetailsRef}
                  className="mt-6 pt-6 border-t border-white/10 space-y-4"
                >
                  {role === 'owner' && (
                    <div>
                      <label htmlFor="survey_salon_name" className="block text-xs text-[#f5f0e8]/75 mb-1.5">
                        Naziv salona *
                      </label>
                      <input
                        id="survey_salon_name"
                        type="text"
                        maxLength={160}
                        required
                        value={salonName}
                        onChange={(e) => {
                          setSalonName(e.target.value)
                          setFieldErrors((prev) => {
                            const next = { ...prev }
                            delete next.salon_name
                            return next
                          })
                        }}
                        placeholder="npr. Studio Bella"
                        className="w-full min-h-[48px] px-4 py-3 rounded-xl bg-[#161616] border border-white/15 text-sm text-[#f5f0e8] placeholder:text-[#f5f0e8]/35 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d4af37]"
                      />
                      {fieldErrors.salon_name && (
                        <p className="text-xs text-[#ff6b6b] mt-1.5" role="alert">
                          {fieldErrors.salon_name}
                        </p>
                      )}
                    </div>
                  )}

                  <div>
                    <label htmlFor="survey_contact_email" className="block text-xs text-[#f5f0e8]/75 mb-1.5">
                      Email *
                    </label>
                    <input
                      id="survey_contact_email"
                      type="email"
                      maxLength={200}
                      required
                      value={contactEmail}
                      onChange={(e) => {
                        setContactEmail(e.target.value)
                        setFieldErrors((prev) => {
                          const next = { ...prev }
                          delete next.contact_email
                          return next
                        })
                      }}
                      placeholder="ime@primer.com"
                      className="w-full min-h-[48px] px-4 py-3 rounded-xl bg-[#161616] border border-white/15 text-sm text-[#f5f0e8] placeholder:text-[#f5f0e8]/35 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d4af37]"
                    />
                    {fieldErrors.contact_email && (
                      <p className="text-xs text-[#ff6b6b] mt-1.5" role="alert">
                        {fieldErrors.contact_email}
                      </p>
                    )}
                  </div>

                  {role === 'owner' && (
                    <div>
                      <label htmlFor="survey_contact_phone" className="block text-xs text-[#f5f0e8]/75 mb-1.5">
                        Telefon (opciono)
                      </label>
                      <input
                        id="survey_contact_phone"
                        type="tel"
                        maxLength={40}
                        value={contactPhone}
                        onChange={(e) => {
                          setContactPhone(e.target.value)
                          setFieldErrors((prev) => {
                            const next = { ...prev }
                            delete next.contact_phone
                            return next
                          })
                        }}
                        placeholder="+387 65 000 000"
                        className="w-full min-h-[48px] px-4 py-3 rounded-xl bg-[#161616] border border-white/15 text-sm text-[#f5f0e8] placeholder:text-[#f5f0e8]/35 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d4af37]"
                      />
                      {fieldErrors.contact_phone && (
                        <p className="text-xs text-[#ff6b6b] mt-1.5" role="alert">
                          {fieldErrors.contact_phone}
                        </p>
                      )}
                    </div>
                  )}

                  <div className="space-y-3 pt-2">
                    <p className="text-xs font-semibold text-[#f5f0e8]/80 uppercase tracking-wider">
                      Saglasnosti
                    </p>
                    <label className="flex items-start gap-3 min-h-[48px] p-4 rounded-2xl bg-[#161616] border border-white/10 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={consentContact}
                        onChange={(e) => {
                          setConsentContact(e.target.checked)
                          setFieldErrors((prev) => {
                            const next = { ...prev }
                            delete next.consent_contact
                            return next
                          })
                        }}
                        className="w-4 h-4 mt-0.5 accent-[#d4af37] shrink-0"
                      />
                      <span className="text-xs sm:text-sm text-[#f5f0e8]/88 leading-relaxed">
                        Saglasan/na sam da me kontaktiraju povodom mog interesovanja za platformu Tvoj Izlog. *
                      </span>
                    </label>
                    {fieldErrors.consent_contact && (
                      <p className="text-xs text-[#ff6b6b]" role="alert">
                        {fieldErrors.consent_contact}
                      </p>
                    )}

                    <label className="flex items-start gap-3 min-h-[48px] p-4 rounded-2xl bg-[#161616] border border-white/10 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={consentMarketing}
                        onChange={(e) => setConsentMarketing(e.target.checked)}
                        className="w-4 h-4 mt-0.5 accent-[#d4af37] shrink-0"
                      />
                      <span className="text-xs sm:text-sm text-[#f5f0e8]/75 leading-relaxed">
                        Želim da povremeno primam novosti i ponude platforme Tvoj Izlog putem emaila.{' '}
                        <span className="text-[#f5f0e8]/45">(opciono)</span>
                      </span>
                    </label>
                  </div>

                  <p className="text-xs text-[#f5f0e8]/55 leading-relaxed">
                    Ako ostavite kontakt podatke, vaš odgovor više nije anoniman i koristi se isključivo
                    u skladu sa datim saglasnostima. Više detalja potražite u{' '}
                    <Link href="/privacy" className="text-[#d4af37] hover:underline">
                      Pravilima privatnosti
                    </Link>
                    .
                  </p>
                </div>
              )}

              {errorMessage && (
                <div
                  role="alert"
                  className="mt-6 bg-[#dc3232]/10 border border-[#dc3232]/35 rounded-xl px-4 py-3 text-sm text-[#ff6b6b]"
                >
                  {errorMessage}
                </div>
              )}

              {contactInterest !== null && (
                <div
                  ref={submitBarRef}
                  className="mt-7 pt-5 border-t border-white/10 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4"
                >
                  <p className="text-xs text-[#f5f0e8]/50">
                    Slanjem potvrđujete da ste upoznati sa{' '}
                    <Link href="/privacy" className="text-[#d4af37] hover:underline">
                      Pravilima privatnosti
                    </Link>
                    .
                  </p>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full sm:w-auto min-h-[50px] px-9 rounded-xl bg-[#d4af37] hover:bg-[#e8c95a] disabled:opacity-60 disabled:cursor-wait text-[#0a0a0a] text-sm font-bold transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d4af37]"
                  >
                    {submitting ? 'Slanje odgovora…' : 'Pošalji anketu →'}
                  </button>
                </div>
              )}
            </fieldset>
          )}
        </form>
      )}
    </div>
  )
}
