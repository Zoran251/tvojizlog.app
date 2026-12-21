import { z } from 'zod'
import { UUID_REGEX } from '@/lib/validation'

export type SurveyRole = 'owner' | 'customer'
export type ContactInterest = 'info' | 'pilot' | 'none'
export type ContactStatus =
  | 'new'
  | 'contacted'
  | 'replied'
  | 'meeting_scheduled'
  | 'pilot_started'
  | 'closed'

export const CONSENT_VERSION = '2026-12-20-v1'
export const PRIVACY_CONTACT_EMAIL = 'info@tvojizlog.app'

export const CONTACT_STATUS_OPTIONS: ReadonlyArray<{ value: ContactStatus; label: string }> = [
  { value: 'new', label: 'Novi' },
  { value: 'contacted', label: 'Kontaktiran' },
  { value: 'replied', label: 'Odgovorio' },
  { value: 'meeting_scheduled', label: 'Sastanak zakazan' },
  { value: 'pilot_started', label: 'Pilot pokrenut' },
  { value: 'closed', label: 'Zatvoren' },
]

export const CONTACT_INTEREST_LABELS: Record<ContactInterest, string> = {
  info: 'Želi više informacija',
  pilot: 'Pilot-testiranje',
  none: 'Samo istraživanje (anonimno)',
}

export const ROLE_LABELS: Record<SurveyRole, string> = {
  owner: 'Vlasnik salona / biznisa',
  customer: 'Klijent / korisnik usluga',
}

export const OTHER_OPTION_LABEL = 'Nešto drugo'

export interface SurveyQuestionDef {
  id: string
  number: number
  title: string
  subtitle?: string
  helper?: string
  type: 'single' | 'multi'
  maxSelect?: number
  options: readonly string[]
  hasOther?: boolean
  hasExactPrice?: boolean
}

export const OWNER_QUESTIONS: readonly SurveyQuestionDef[] = [
  {
    id: 'q1_organization',
    number: 1,
    title: 'Kako trenutno organizujete termine?',
    type: 'single',
    options: [
      'Papirni rokovnik',
      'Telefonski pozivi, Viber ili WhatsApp',
      'Digitalna aplikacija',
      'Kombinacija više načina',
      'Ne radimo sa zakazivanjem',
    ],
  },
  {
    id: 'q2_challenges',
    number: 2,
    title: 'Šta vam predstavlja najveći izazov u svakodnevnom poslovanju?',
    helper: 'Izaberite najviše dva odgovora.',
    type: 'multi',
    maxSelect: 2,
    options: [
      'Otkazivanje termina i nepojavljivanje klijenata',
      'Previše telefonskih poziva i poruka',
      'Organizacija zaposlenih i rasporeda',
      'Evidencija klijenata, usluga i poslovanja',
      'Privlačenje novih klijenata',
      'Praćenje prihoda, troškova i zaliha',
      'Nemam značajnijih problema',
      OTHER_OPTION_LABEL,
    ],
    hasOther: true,
  },
  {
    id: 'q3_ideal_tool',
    number: 3,
    title: 'Kreirajte svoj idealan poslovni alat!',
    subtitle:
      'Kada biste imali mogućnost da kreirate sopstveni digitalni alat koji bi vam olakšao svakodnevno poslovanje, koje funkcionalnosti biste želeli da sadrži?',
    helper: 'Izaberite najviše pet odgovora.',
    type: 'multi',
    maxSelect: 5,
    options: [
      'Online zakazivanje termina',
      'Upravljanje zalihama (lager)',
      'Upravljanje zaposlenima i rasporedima',
      'Sistem lojalnosti i nagrađivanja klijenata',
      'Smanjenje nepojavljivanja klijenata',
      'Digitalni kartoni i istorija poseta',
      'Finansijska analitika poslovanja',
      'Automatske poruke i podsetnici',
      'Online izlog sa uslugama, cenama i recenzijama',
      'Marketing i privlačenje novih klijenata',
      'Upravljanje uslugama i cenama',
      'Online plaćanje i avansne rezervacije',
      'AI virtuelni asistent',
      OTHER_OPTION_LABEL,
    ],
    hasOther: true,
  },
  {
    id: 'q4_pricing',
    number: 4,
    title: 'Koliko biste bili spremni da platite?',
    subtitle:
      'Kada biste imali digitalni alat koji sadrži funkcionalnosti koje ste prethodno odabrali i koji vam olakšava svakodnevno poslovanje, koliko biste bili spremni da izdvojite mesečno za njegovo korišćenje?',
    helper: 'Izaberite jedan odgovor.',
    type: 'single',
    options: [
      'Do 20 KM',
      '21–40 KM',
      '41–60 KM',
      '61–80 KM',
      '81–100 KM',
      'Više od 100 KM',
      'Ne bih plaćao/la ovakav alat',
    ],
    hasExactPrice: true,
  },
] as const

export const CUSTOMER_QUESTIONS: readonly SurveyQuestionDef[] = [
  {
    id: 'q1_discovery',
    number: 1,
    title: 'Kako najčešće pronalazite salon ili drugu uslugu?',
    helper: 'Izaberite jedan odgovor.',
    type: 'single',
    options: [
      'Preporuka prijatelja ili porodice',
      'Google pretraga',
      'Instagram ili Facebook',
      'Već imam omiljeni salon ili pružaoca usluga',
      OTHER_OPTION_LABEL,
    ],
    hasOther: true,
  },
  {
    id: 'q2_booking_method',
    number: 2,
    title: 'Kako najčešće zakazujete termine?',
    helper: 'Izaberite jedan odgovor.',
    type: 'single',
    options: [
      'Telefonskim pozivom',
      'Viberom, WhatsAppom ili porukom',
      'Putem aplikacije ili web-stranice',
      'Lično, dolaskom u salon',
      'Ne zakazujem termine unapred',
    ],
  },
  {
    id: 'q3_pain_points',
    number: 3,
    title: 'Šta vam najviše smeta prilikom zakazivanja?',
    helper: 'Izaberite najviše dva odgovora.',
    type: 'multi',
    maxSelect: 2,
    options: [
      'Niko se ne javlja ili dugo čekam odgovor',
      'Ne vidim slobodne termine unapred',
      'Zaboravljam zakazane termine',
      'Komplikovano otkazivanje ili izmena termina',
      'Ne znam tačne cene i trajanje usluga',
      'Nemam većih problema',
      OTHER_OPTION_LABEL,
    ],
    hasOther: true,
  },
  {
    id: 'q4_desired_platform',
    number: 4,
    title: 'Šta biste najviše voleli da imate na jednoj platformi?',
    helper: 'Izaberite najviše tri odgovora.',
    type: 'multi',
    maxSelect: 3,
    options: [
      'Online zakazivanje 24/7 bez pozivanja',
      'Pregled slobodnih termina u realnom vremenu',
      'Automatske podsetnike pred termin',
      'Pregled cena, usluga i recenzija',
      'Program lojalnosti i nagrade za redovne posete',
      'Jednostavno otkazivanje i izmenu termina',
      OTHER_OPTION_LABEL,
    ],
    hasOther: true,
  },
] as const

export function getQuestionsForRole(role: SurveyRole): readonly SurveyQuestionDef[] {
  return role === 'owner' ? OWNER_QUESTIONS : CUSTOMER_QUESTIONS
}

export interface PriceRangeBound {
  min: number
  max: number
  label: string
  allowZeroOnly?: boolean
}

export const PRICE_RANGE_BOUNDS: Record<string, PriceRangeBound> = {
  'Do 20 KM': { min: 1, max: 20, label: 'između 1 i 20 KM' },
  '21–40 KM': { min: 21, max: 40, label: 'između 21 i 40 KM' },
  '41–60 KM': { min: 41, max: 60, label: 'između 41 i 60 KM' },
  '61–80 KM': { min: 61, max: 80, label: 'između 61 i 80 KM' },
  '81–100 KM': { min: 81, max: 100, label: 'između 81 i 100 KM' },
  'Više od 100 KM': { min: 100.01, max: 1000, label: 'veći od 100 KM (do 1000 KM)' },
  'Ne bih plaćao/la ovakav alat': {
    min: 0,
    max: 0,
    label: '0 KM (ili ostavite prazno)',
    allowZeroOnly: true,
  },
}

/**
 * Provjerava da li se opcioni tačan iznos u KM slaže sa odabranim cenovnim rasponom.
 * Vraća poruku greške ili null ako je unos validan.
 */
export function validateExactPriceAgainstRange(
  priceRange: string | undefined,
  exactPrice: number | null | undefined,
): string | null {
  if (exactPrice === null || exactPrice === undefined) return null
  if (typeof exactPrice !== 'number' || !Number.isFinite(exactPrice)) {
    return 'Tačan iznos mora biti validan broj.'
  }
  if (exactPrice < 0 || exactPrice > 1000) {
    return 'Tačan iznos mora biti između 0 i 1000 KM.'
  }
  if (!priceRange) {
    return 'Prvo izaberite cenovni raspon za pitanje 4.'
  }

  const bound = PRICE_RANGE_BOUNDS[priceRange]
  if (!bound) {
    return 'Nevažeći cenovni raspon.'
  }

  if (bound.allowZeroOnly) {
    if (exactPrice !== 0) {
      return 'Za opciju „Ne bih plaćao/la ovakav alat“ unesite 0 KM ili ostavite polje praznim.'
    }
    return null
  }

  if (exactPrice === 0) {
    return `Uneseni iznos (0 KM) nije u skladu sa izabranim rasponom „${priceRange}“. Očekuje se iznos ${bound.label}.`
  }

  if (priceRange === 'Do 20 KM') {
    if (exactPrice > 0 && exactPrice <= 20) return null
    return `Uneseni iznos (${exactPrice} KM) nije u skladu sa izabranim rasponom „${priceRange}“. Unesite iznos veći od 0 i do 20 KM.`
  }

  if (exactPrice < bound.min || exactPrice > bound.max) {
    return `Uneseni iznos (${exactPrice} KM) nije u skladu sa izabranim rasponom „${priceRange}“. Unesite iznos ${bound.label}.`
  }

  return null
}

const cleanText = (max: number) => z.string().trim().max(max)

export const surveySubmitSchema = z
  .object({
    submission_id: z.string().trim().regex(UUID_REGEX, 'Neispravan identifikator slanja.'),
    role: z.enum(['owner', 'customer']),
    answers: z.record(z.string(), z.unknown()),
    exact_monthly_price_km: z
      .union([z.number(), z.string(), z.null(), z.undefined()])
      .transform((val) => {
        if (val === null || val === undefined) return null
        if (typeof val === 'string') {
          const normalized = val.trim().replace(',', '.')
          if (!normalized) return null
          const parsed = Number(normalized)
          return parsed
        }
        return val
      }),
    contact_interest: z.enum(['info', 'pilot', 'none']),
    salon_name: cleanText(160).nullable().optional(),
    contact_email: cleanText(200).nullable().optional(),
    contact_phone: cleanText(40).nullable().optional(),
    consent_contact: z.boolean().default(false),
    consent_marketing: z.boolean().default(false),
    website: z.string().max(200).optional(), // honeypot polje
  })
  .superRefine((data, ctx) => {
    const questions = getQuestionsForRole(data.role)
    const allowedKeys = new Set<string>()

    for (const q of questions) {
      allowedKeys.add(q.id)
      if (q.hasOther) allowedKeys.add(`${q.id}_other`)

      const raw = data.answers[q.id]
      if (q.type === 'single') {
        if (typeof raw !== 'string' || !q.options.includes(raw)) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ['answers', q.id],
            message: `Molimo odgovorite na pitanje ${q.number}.`,
          })
          continue
        }
        if (q.hasOther && raw === OTHER_OPTION_LABEL) {
          const otherVal =
            typeof data.answers[`${q.id}_other`] === 'string'
              ? (data.answers[`${q.id}_other`] as string).trim()
              : ''
          if (otherVal.length < 2) {
            ctx.addIssue({
              code: z.ZodIssueCode.custom,
              path: ['answers', `${q.id}_other`],
              message: `Molimo kratko opišite „Nešto drugo“ u pitanju ${q.number}.`,
            })
          } else if (otherVal.length > 300) {
            ctx.addIssue({
              code: z.ZodIssueCode.custom,
              path: ['answers', `${q.id}_other`],
              message: `Dodatni tekst u pitanju ${q.number} može imati najviše 300 znakova.`,
            })
          }
        }
      } else {
        if (!Array.isArray(raw) || raw.length === 0) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ['answers', q.id],
            message: `Izaberite barem jedan odgovor na pitanje ${q.number}.`,
          })
          continue
        }
        const unique = Array.from(new Set(raw.filter((v): v is string => typeof v === 'string')))
        if (unique.length !== raw.length) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ['answers', q.id],
            message: `Neispravni duplikati u pitanju ${q.number}.`,
          })
          continue
        }
        if (unique.some((item) => !q.options.includes(item))) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ['answers', q.id],
            message: `Nevažeća opcija u pitanju ${q.number}.`,
          })
          continue
        }
        if (q.maxSelect && unique.length > q.maxSelect) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ['answers', q.id],
            message: `U pitanju ${q.number} možete izabrati najviše ${q.maxSelect} odgovora.`,
          })
          continue
        }
        if (q.hasOther && unique.includes(OTHER_OPTION_LABEL)) {
          const otherVal =
            typeof data.answers[`${q.id}_other`] === 'string'
              ? (data.answers[`${q.id}_other`] as string).trim()
              : ''
          if (otherVal.length < 2) {
            ctx.addIssue({
              code: z.ZodIssueCode.custom,
              path: ['answers', `${q.id}_other`],
              message: `Molimo kratko opišite „Nešto drugo“ u pitanju ${q.number}.`,
            })
          } else if (otherVal.length > 300) {
            ctx.addIssue({
              code: z.ZodIssueCode.custom,
              path: ['answers', `${q.id}_other`],
              message: `Dodatni tekst u pitanju ${q.number} može imati najviše 300 znakova.`,
            })
          }
        }
      }
    }

    // Validacija tačnog iznosa u KM (samo vlasnici salona)
    if (data.role === 'owner' && data.exact_monthly_price_km !== null) {
      if (typeof data.exact_monthly_price_km !== 'number' || !Number.isFinite(data.exact_monthly_price_km)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['exact_monthly_price_km'],
          message: 'Tačan iznos u KM mora biti validan broj.',
        })
      } else {
        const range = typeof data.answers.q4_pricing === 'string' ? data.answers.q4_pricing : undefined
        const priceErr = validateExactPriceAgainstRange(range, data.exact_monthly_price_km)
        if (priceErr) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ['exact_monthly_price_km'],
            message: priceErr,
          })
        }
      }
    }

    // Kontakt ograničenja
    if (data.role === 'customer' && data.contact_interest === 'pilot') {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['contact_interest'],
        message: 'Opcija pilot-testiranja namijenjena je vlasnicima salona.',
      })
    }

    if (data.contact_interest !== 'none') {
      const email = (data.contact_email || '').trim()
      if (!email || !z.string().email().safeParse(email).success) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['contact_email'],
          message: 'Unesite ispravnu email adresu.',
        })
      }

      if (data.role === 'owner') {
        const salonName = (data.salon_name || '').trim()
        if (salonName.length < 2) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ['salon_name'],
            message: 'Unesite naziv salona (najmanje 2 znaka).',
          })
        }
        const phone = (data.contact_phone || '').trim()
        if (phone && (phone.length < 6 || !/^[+\d\s()/-]{6,40}$/.test(phone))) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ['contact_phone'],
            message: 'Unesite ispravan broj telefona ili ostavite polje praznim.',
          })
        }
      }

      if (!data.consent_contact) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['consent_contact'],
          message: 'Morate potvrditi saglasnost za kontakt kako bismo vam se javili.',
        })
      }
    }

    // Zabranimo neočekivane ključeve u answers objektu
    for (const k of Object.keys(data.answers)) {
      if (!allowedKeys.has(k)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['answers', k],
          message: 'Neočekivano polje u odgovorima.',
        })
      }
    }
  })

export type ValidatedSurveyPayload = z.infer<typeof surveySubmitSchema>

/**
 * Vraća očišćen objekat odgovora (zadržava samo validna pitanja i uslovna _other polja).
 */
export function sanitizeSurveyAnswers(
  role: SurveyRole,
  answers: Record<string, unknown>,
): Record<string, string | string[]> {
  const clean: Record<string, string | string[]> = {}
  const questions = getQuestionsForRole(role)
  for (const q of questions) {
    const raw = answers[q.id]
    if (q.type === 'single' && typeof raw === 'string') {
      clean[q.id] = raw
      if (q.hasOther && raw === OTHER_OPTION_LABEL) {
        const otherVal = answers[`${q.id}_other`]
        if (typeof otherVal === 'string' && otherVal.trim()) {
          clean[`${q.id}_other`] = otherVal.trim().slice(0, 300)
        }
      }
    } else if (q.type === 'multi' && Array.isArray(raw)) {
      const unique = Array.from(new Set(raw.filter((v): v is string => typeof v === 'string')))
      clean[q.id] = unique
      if (q.hasOther && unique.includes(OTHER_OPTION_LABEL)) {
        const otherVal = answers[`${q.id}_other`]
        if (typeof otherVal === 'string' && otherVal.trim()) {
          clean[`${q.id}_other`] = otherVal.trim().slice(0, 300)
        }
      }
    }
  }
  return clean
}

export interface SurveyResponseRow {
  id: string
  submission_id: string
  role: SurveyRole
  answers: Record<string, unknown>
  exact_monthly_price_km: number | string | null
  contact_interest: ContactInterest
  salon_name: string | null
  contact_email: string | null
  contact_phone: string | null
  consent_contact: boolean
  consent_marketing: boolean
  consent_version: string
  consent_timestamp: string | null
  consent_contact_revoked_at: string | null
  consent_marketing_revoked_at: string | null
  contact_source: string
  contact_status: ContactStatus
  created_at: string
}

export interface QuestionOptionStat {
  option: string
  count: number
  percent: number
}

export interface QuestionAnalytics {
  id: string
  number: number
  title: string
  type: 'single' | 'multi'
  maxSelect?: number
  respondentsCount: number
  options: QuestionOptionStat[]
  otherTexts: string[]
}

export interface PricingSummary {
  exactCount: number
  meanKm: number | null
  medianKm: number | null
  minKm: number | null
  maxKm: number | null
}

export interface SurveyAnalytics {
  totals: {
    all: number
    owners: number
    customers: number
    interestedInfo: number
    interestedPilot: number
    marketingConsent: number
  }
  ownerQuestions: QuestionAnalytics[]
  customerQuestions: QuestionAnalytics[]
  pricing: PricingSummary
}

function roundTo2(value: number): number {
  return Math.round(value * 100) / 100
}

function computeQuestionStats(
  rows: readonly SurveyResponseRow[],
  questions: readonly SurveyQuestionDef[],
): QuestionAnalytics[] {
  return questions.map((q) => {
    const counts = new Map<string, number>()
    for (const opt of q.options) counts.set(opt, 0)
    const otherTexts: string[] = []
    let respondentsCount = 0

    for (const row of rows) {
      const ans = row.answers && typeof row.answers === 'object' ? row.answers : {}
      const raw = ans[q.id]
      if (q.type === 'single') {
        if (typeof raw === 'string' && raw.length > 0) {
          respondentsCount += 1
          if (counts.has(raw)) {
            counts.set(raw, (counts.get(raw) || 0) + 1)
          }
          if (q.hasOther && raw === OTHER_OPTION_LABEL) {
            const other = ans[`${q.id}_other`]
            if (typeof other === 'string' && other.trim()) otherTexts.push(other.trim())
          }
        }
      } else if (Array.isArray(raw) && raw.length > 0) {
        const unique = Array.from(new Set(raw.filter((v): v is string => typeof v === 'string')))
        if (unique.length > 0) {
          respondentsCount += 1
          for (const item of unique) {
            if (counts.has(item)) {
              counts.set(item, (counts.get(item) || 0) + 1)
            }
          }
          if (q.hasOther && unique.includes(OTHER_OPTION_LABEL)) {
            const other = ans[`${q.id}_other`]
            if (typeof other === 'string' && other.trim()) otherTexts.push(other.trim())
          }
        }
      }
    }

    const options: QuestionOptionStat[] = q.options.map((opt) => {
      const count = counts.get(opt) || 0
      const percent = respondentsCount > 0 ? roundTo2((count / respondentsCount) * 100) : 0
      return { option: opt, count, percent }
    })

    return {
      id: q.id,
      number: q.number,
      title: q.title,
      type: q.type,
      maxSelect: q.maxSelect,
      respondentsCount,
      options,
      otherTexts,
    }
  })
}

export function computeSurveyAnalytics(rows: readonly SurveyResponseRow[]): SurveyAnalytics {
  const owners = rows.filter((r) => r.role === 'owner')
  const customers = rows.filter((r) => r.role === 'customer')

  // Razdvojeni KPI brojači — nikada ne miješati info, pilot i marketing!
  const interestedInfo = rows.filter((r) => r.contact_interest === 'info').length
  const interestedPilot = rows.filter((r) => r.contact_interest === 'pilot').length
  const marketingConsent = rows.filter(
    (r) => r.consent_marketing === true && !r.consent_marketing_revoked_at,
  ).length

  // Prosjek i medijana ISKLJUČIVO iz stvarnih tačno unijetih KM vrijednosti
  const exactValues: number[] = []
  for (const row of owners) {
    if (row.exact_monthly_price_km === null || row.exact_monthly_price_km === undefined) continue
    const num = Number(row.exact_monthly_price_km)
    if (Number.isFinite(num) && num >= 0 && num <= 1000) {
      exactValues.push(num)
    }
  }
  exactValues.sort((a, b) => a - b)

  let pricing: PricingSummary = {
    exactCount: 0,
    meanKm: null,
    medianKm: null,
    minKm: null,
    maxKm: null,
  }

  if (exactValues.length > 0) {
    const sum = exactValues.reduce((acc, v) => acc + v, 0)
    const mid = Math.floor(exactValues.length / 2)
    const median =
      exactValues.length % 2 === 0
        ? (exactValues[mid - 1] + exactValues[mid]) / 2
        : exactValues[mid]
    pricing = {
      exactCount: exactValues.length,
      meanKm: roundTo2(sum / exactValues.length),
      medianKm: roundTo2(median),
      minKm: exactValues[0],
      maxKm: exactValues[exactValues.length - 1],
    }
  }

  return {
    totals: {
      all: rows.length,
      owners: owners.length,
      customers: customers.length,
      interestedInfo,
      interestedPilot,
      marketingConsent,
    },
    ownerQuestions: computeQuestionStats(owners, OWNER_QUESTIONS),
    customerQuestions: computeQuestionStats(customers, CUSTOMER_QUESTIONS),
    pricing,
  }
}

export function generateSubmissionId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  // Fallback RFC4122 v4 generator
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0
    const v = c === 'x' ? r : (r & 0x3) | 0x8
    return v.toString(16)
  })
}
