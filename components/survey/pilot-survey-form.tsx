'use client'

import React, { useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import {
  generateSubmissionId,
  getQuestionsForRole,
  OTHER_OPTION_LABEL,
  validateExactPriceAgainstRange,
  type ContactInterest,
  type SurveyRole,
} from '@/lib/survey'

export function PilotSurveyForm() {
  const [role, setRole] = useState<SurveyRole | null>(null)
  const [answers, setAnswers] = useState<Record<string, string | string[]>>({})
  const [exactPrice, setExactPrice] = useState('')
  const [contactInterest, setContactInterest] = useState<ContactInterest>('none')
  const [salonName, setSalonName] = useState('')
  const [contactEmail, setContactEmail] = useState('')
  const [contactPhone, setContactPhone] = useState('')
  const [consentContact, setConsentContact] = useState(false)
  const [consentMarketing, setConsentMarketing] = useState(false)
  const [website, setWebsite] = useState('') // honeypot

  const [submissionId, setSubmissionId] = useState<string>(() => generateSubmissionId())
  const submitLockRef = useRef(false)
  const [submitting, setSubmitting] = useState(false)
  const [errorMessage, setErrorMessage] = useState('')
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const [submitted, setSubmitted] = useState(false)
  const [wasDuplicate, setWasDuplicate] = useState(false)

  const questions = useMemo(() => (role ? getQuestionsForRole(role) : []), [role])

  const selectedPriceRange =
    role === 'owner' && typeof answers.q4_pricing === 'string' ? answers.q4_pricing : undefined

  const livePriceValidationError = useMemo(() => {
    if (role !== 'owner' || !exactPrice.trim()) return null
    const parsed = Number(exactPrice.trim().replace(',', '.'))
    if (!Number.isFinite(parsed)) return 'Unesite ispravan broj u KM.'
    return validateExactPriceAgainstRange(selectedPriceRange, parsed)
  }, [role, exactPrice, selectedPriceRange])

  const selectRole = (nextRole: SurveyRole) => {
    setRole(nextRole)
    setAnswers({})
    setExactPrice('')
    setContactInterest('none')
    setSalonName('')
    setContactEmail('')
    setContactPhone('')
    setConsentContact(false)
    setConsentMarketing(false)
    setErrorMessage('')
    setFieldErrors({})
    setSubmissionId(generateSubmissionId())
  }

  const handleSingleChange = (questionId: string, option: string) => {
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
  }

  const handleMultiToggle = (questionId: string, option: string, maxSelect?: number) => {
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

  const handleContactInterestChange = (value: ContactInterest) => {
    setContactInterest(value)
    if (value === 'none') {
      setConsentContact(false)
      setConsentMarketing(false)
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

    if (contactInterest !== 'none') {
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
          contact_interest: contactInterest,
          salon_name: contactInterest !== 'none' && role === 'owner' ? salonName.trim() : null,
          contact_email: contactInterest !== 'none' ? contactEmail.trim() : null,
          contact_phone:
            contactInterest !== 'none' && role === 'owner' && contactPhone.trim()
              ? contactPhone.trim()
              : null,
          consent_contact: contactInterest !== 'none' ? consentContact : false,
          consent_marketing: contactInterest !== 'none' ? consentMarketing : false,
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
    setContactInterest('none')
    setSalonName('')
    setContactEmail('')
    setContactPhone('')
    setConsentContact(false)
    setConsentMarketing(false)
    setWebsite('')
    setFieldErrors({})
    setErrorMessage('')
    setSubmitted(false)
    setWasDuplicate(false)
    setSubmissionId(generateSubmissionId())
  }

  if (submitted) {
    return (
      <div className="bg-[#111111] border border-[#d4af37]/30 rounded-2xl p-8 sm:p-12 text-center">
        <div className="w-12 h-12 mx-auto mb-5 rounded-full bg-[#d4af37]/15 border border-[#d4af37]/40 flex items-center justify-center text-[#d4af37] text-xl">
          ✓
        </div>
        <h2
          className="text-2xl sm:text-3xl font-bold text-[#f5f0e8] mb-3"
          style={{ fontFamily: 'Georgia, serif' }}
        >
          Hvala vam na izdvojenom vremenu!
        </h2>
        <p className="text-sm sm:text-base text-[#f5f0e8]/80 max-w-xl mx-auto leading-relaxed mb-2">
          Vaše iskustvo. Naše znanje. Zajednički napredak.
        </p>
        <p className="text-sm text-[#d4af37] font-medium mb-6">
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
            className="min-h-[44px] px-6 inline-flex items-center justify-center rounded-xl bg-[#d4af37] hover:bg-[#e8c95a] text-[#0a0a0a] text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d4af37]"
          >
            ← Nazad na početnu stranicu
          </Link>
          <button
            type="button"
            onClick={resetForNewResponse}
            className="min-h-[44px] px-6 inline-flex items-center justify-center rounded-xl border border-[#d4af37]/35 bg-[#161616] text-[#f5f0e8]/85 hover:border-[#d4af37] text-sm font-medium transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d4af37]"
          >
            Popuni drugu anketu
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Uvodna kartica */}
      <div className="bg-[#111111] border border-[#d4af37]/25 rounded-2xl p-6 sm:p-8">
        <p className="text-xs uppercase tracking-[0.18em] text-[#d4af37] font-semibold mb-3">
          Pilot-faza · Tvoj Izlog
        </p>
        <h1
          className="text-2xl sm:text-4xl font-bold text-[#f5f0e8] leading-tight mb-4"
          style={{ fontFamily: 'Georgia, serif' }}
        >
          Vaše iskustvo oblikuje budućnost poslovanja!
        </h1>
        <p className="text-sm sm:text-base text-[#f5f0e8]/75 leading-relaxed mb-3">
          Platforma Tvoj Izlog nalazi se u pilot-fazi razvoja. Želimo da razumemo svakodnevne
          izazove vlasnika salona i potrebe klijenata kako bismo razvijali digitalna rešenja prema
          stvarnim potrebama.
        </p>
        <div className="flex flex-wrap gap-x-6 gap-y-2 text-xs sm:text-sm text-[#f5f0e8]/60 pt-2 border-t border-white/10">
          <span>Dobrovoljna i anonimna bez ostavljanja kontakta</span>
          <span>Trajanje: približno 2 minuta</span>
          <Link
            href="/privacy"
            className="text-[#d4af37] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d4af37] rounded"
          >
            Pravila privatnosti
          </Link>
        </div>
      </div>

      {/* Korak 1: Izbor uloge */}
      <section aria-labelledby="role-heading" className="bg-[#111111] border border-white/10 rounded-2xl p-6 sm:p-8">
        <h2 id="role-heading" className="text-base sm:text-lg font-semibold text-[#f5f0e8] mb-1">
          Izaberite svoju ulogu
        </h2>
        <p className="text-sm text-[#f5f0e8]/55 mb-5">
          Pitanja se prilagođavaju vašem iskustvu.
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <button
            type="button"
            onClick={() => selectRole('owner')}
            aria-pressed={role === 'owner'}
            className={`text-left p-5 rounded-xl border transition-colors min-h-[44px] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d4af37] ${
              role === 'owner'
                ? 'bg-[#d4af37]/12 border-[#d4af37] text-[#f5f0e8]'
                : 'bg-[#161616] border-white/10 text-[#f5f0e8]/85 hover:border-[#d4af37]/50'
            }`}
          >
            <div className="text-base font-semibold mb-1">Vlasnik salona / biznisa</div>
            <div className="text-xs sm:text-sm text-[#f5f0e8]/60 leading-relaxed">
              4 kratka pitanja o organizaciji termina, izazovima, idealnom alatu i cijeni.
            </div>
          </button>

          <button
            type="button"
            onClick={() => selectRole('customer')}
            aria-pressed={role === 'customer'}
            className={`text-left p-5 rounded-xl border transition-colors min-h-[44px] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d4af37] ${
              role === 'customer'
                ? 'bg-[#d4af37]/12 border-[#d4af37] text-[#f5f0e8]'
                : 'bg-[#161616] border-white/10 text-[#f5f0e8]/85 hover:border-[#d4af37]/50'
            }`}
          >
            <div className="text-base font-semibold mb-1">Klijent / korisnik usluga</div>
            <div className="text-xs sm:text-sm text-[#f5f0e8]/60 leading-relaxed">
              4 kratka pitanja o pronalasku salona, zakazivanju i željenim pogodnostima.
            </div>
          </button>
        </div>
      </section>

      {/* Pitanja */}
      {role && (
        <form onSubmit={(e) => void handleSubmit(e)} noValidate className="space-y-6">
          {/* Honeypot polje (nevidljivo za ljude) */}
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

          {questions.map((q) => {
            const qErr = fieldErrors[`answers.${q.id}`]
            const otherErr = fieldErrors[`answers.${q.id}_other`]
            const singleVal = typeof answers[q.id] === 'string' ? (answers[q.id] as string) : ''
            const multiVal = Array.isArray(answers[q.id]) ? (answers[q.id] as string[]) : []
            const showOtherInput =
              q.hasOther &&
              (q.type === 'single'
                ? singleVal === OTHER_OPTION_LABEL
                : multiVal.includes(OTHER_OPTION_LABEL))

            return (
              <fieldset
                key={q.id}
                className="bg-[#111111] border border-white/10 rounded-2xl p-6 sm:p-8 m-0"
              >
                <legend className="sr-only">
                  Pitanje {q.number}: {q.title}
                </legend>
                <div className="flex items-start justify-between gap-4 mb-2">
                  <h3 className="text-base sm:text-lg font-semibold text-[#f5f0e8] leading-snug">
                    <span className="text-[#d4af37] tabular-nums mr-2">{q.number}.</span>
                    {q.title}
                  </h3>
                  {q.type === 'multi' && q.maxSelect && (
                    <span className="text-xs text-[#f5f0e8]/55 tabular-nums whitespace-nowrap pt-0.5">
                      {multiVal.length} / {q.maxSelect}
                    </span>
                  )}
                </div>

                {q.subtitle && (
                  <p className="text-sm text-[#f5f0e8]/70 leading-relaxed mb-2">{q.subtitle}</p>
                )}
                {q.helper && (
                  <p className="text-xs text-[#d4af37]/90 font-medium mb-4">{q.helper}</p>
                )}

                <div className="space-y-2.5 mt-4">
                  {q.options.map((opt) => {
                    const checked = q.type === 'single' ? singleVal === opt : multiVal.includes(opt)
                    const disabled =
                      q.type === 'multi' &&
                      !checked &&
                      Boolean(q.maxSelect && multiVal.length >= q.maxSelect)

                    return (
                      <label
                        key={opt}
                        className={`flex items-center gap-3.5 px-4 py-3.5 min-h-[44px] rounded-xl border transition-colors ${
                          checked
                            ? 'bg-[#d4af37]/12 border-[#d4af37] text-[#f5f0e8]'
                            : disabled
                              ? 'bg-[#161616]/50 border-white/5 text-[#f5f0e8]/40 cursor-not-allowed'
                              : 'bg-[#161616] border-white/10 text-[#f5f0e8]/85 hover:border-[#d4af37]/45 cursor-pointer'
                        }`}
                      >
                        <input
                          type={q.type === 'single' ? 'radio' : 'checkbox'}
                          name={q.id}
                          checked={checked}
                          disabled={disabled}
                          onChange={() =>
                            q.type === 'single'
                              ? handleSingleChange(q.id, opt)
                              : handleMultiToggle(q.id, opt, q.maxSelect)
                          }
                          className="w-4 h-4 accent-[#d4af37] shrink-0"
                        />
                        <span className="text-sm leading-snug">{opt}</span>
                      </label>
                    )
                  })}
                </div>

                {showOtherInput && (
                  <div className="mt-4">
                    <label
                      htmlFor={`${q.id}_other`}
                      className="block text-xs text-[#f5f0e8]/70 mb-1.5"
                    >
                      Navedite detaljnije (Nešto drugo):
                    </label>
                    <input
                      id={`${q.id}_other`}
                      type="text"
                      maxLength={300}
                      value={typeof answers[`${q.id}_other`] === 'string' ? (answers[`${q.id}_other`] as string) : ''}
                      onChange={(e) => handleOtherText(q.id, e.target.value)}
                      placeholder="Upišite svoj odgovor..."
                      className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-[#161616] border border-[#d4af37]/35 text-sm text-[#f5f0e8] placeholder:text-[#f5f0e8]/35 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d4af37]"
                    />
                    {otherErr && <p className="text-xs text-[#ff6b6b] mt-1.5">{otherErr}</p>}
                  </div>
                )}

                {q.hasExactPrice && (
                  <div className="mt-5 pt-4 border-t border-white/10">
                    <label
                      htmlFor="exact_monthly_price_km"
                      className="block text-sm text-[#f5f0e8]/80 mb-2"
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
                        placeholder="npr. 35"
                        className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-[#161616] border border-white/15 text-sm text-[#f5f0e8] tabular-nums placeholder:text-[#f5f0e8]/35 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d4af37]"
                      />
                      <span className="text-sm text-[#f5f0e8]/60 whitespace-nowrap">KM / mjesečno</span>
                    </div>
                    {(fieldErrors.exact_monthly_price_km || livePriceValidationError) && (
                      <p className="text-xs text-[#ff6b6b] mt-2" role="alert">
                        {fieldErrors.exact_monthly_price_km || livePriceValidationError}
                      </p>
                    )}
                  </div>
                )}

                {qErr && (
                  <p className="text-xs text-[#ff6b6b] mt-3" role="alert">
                    {qErr}
                  </p>
                )}
              </fieldset>
            )
          })}

          {/* Sekcija za dobrovoljni kontakt */}
          <fieldset className="bg-[#111111] border border-[#d4af37]/25 rounded-2xl p-6 sm:p-8 m-0">
            <legend className="sr-only">Želite li da ostanemo u kontaktu?</legend>
            <h3 className="text-base sm:text-lg font-semibold text-[#f5f0e8] mb-2">
              Želite li da ostanemo u kontaktu?
            </h3>
            <p className="text-sm text-[#f5f0e8]/70 leading-relaxed mb-4">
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
              ).map((opt) => (
                <label
                  key={opt.value}
                  className={`flex items-center gap-3.5 px-4 py-3.5 min-h-[44px] rounded-xl border transition-colors cursor-pointer ${
                    contactInterest === opt.value
                      ? 'bg-[#d4af37]/12 border-[#d4af37] text-[#f5f0e8]'
                      : 'bg-[#161616] border-white/10 text-[#f5f0e8]/85 hover:border-[#d4af37]/45'
                  }`}
                >
                  <input
                    type="radio"
                    name="contact_interest"
                    checked={contactInterest === opt.value}
                    onChange={() => handleContactInterestChange(opt.value)}
                    className="w-4 h-4 accent-[#d4af37] shrink-0"
                  />
                  <span className="text-sm">{opt.label}</span>
                </label>
              ))}
            </div>

            {contactInterest !== 'none' && (
              <div className="mt-5 pt-5 border-t border-white/10 space-y-4">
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
                      className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-[#161616] border border-white/15 text-sm text-[#f5f0e8] placeholder:text-[#f5f0e8]/35 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d4af37]"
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
                    className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-[#161616] border border-white/15 text-sm text-[#f5f0e8] placeholder:text-[#f5f0e8]/35 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d4af37]"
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
                      className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-[#161616] border border-white/15 text-sm text-[#f5f0e8] placeholder:text-[#f5f0e8]/35 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d4af37]"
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
                  <label className="flex items-start gap-3 min-h-[44px] p-3.5 rounded-xl bg-[#161616] border border-white/10 cursor-pointer">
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
                    <span className="text-xs sm:text-sm text-[#f5f0e8]/85 leading-relaxed">
                      Saglasan/na sam da me kontaktiraju povodom mog interesovanja za platformu Tvoj Izlog. *
                    </span>
                  </label>
                  {fieldErrors.consent_contact && (
                    <p className="text-xs text-[#ff6b6b]" role="alert">
                      {fieldErrors.consent_contact}
                    </p>
                  )}

                  <label className="flex items-start gap-3 min-h-[44px] p-3.5 rounded-xl bg-[#161616] border border-white/10 cursor-pointer">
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
          </fieldset>

          {errorMessage && (
            <div
              role="alert"
              className="bg-[#dc3232]/10 border border-[#dc3232]/35 rounded-xl px-4 py-3 text-sm text-[#ff6b6b]"
            >
              {errorMessage}
            </div>
          )}

          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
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
              className="w-full sm:w-auto min-h-[48px] px-8 rounded-xl bg-[#d4af37] hover:bg-[#e8c95a] disabled:opacity-60 disabled:cursor-wait text-[#0a0a0a] text-sm font-bold transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d4af37]"
            >
              {submitting ? 'Slanje odgovora…' : 'Pošalji anketu →'}
            </button>
          </div>
        </form>
      )}
    </div>
  )
}
