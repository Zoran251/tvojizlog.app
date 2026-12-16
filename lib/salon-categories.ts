export const SALON_KATEGORIJA_VALUES = ['frizeri', 'kozmetika', 'grumeri', 'veterinari'] as const

export type SalonKategorija = (typeof SALON_KATEGORIJA_VALUES)[number]

export interface SalonCategoryMeta {
  id: SalonKategorija
  label: string
  hubTitle: string
  schemaType: 'HairSalon' | 'BeautySalon' | 'LocalBusiness' | 'VeterinaryCare'
  description: string
  shortHint: string
}

export const SALON_CATEGORIES: readonly SalonCategoryMeta[] = [
  {
    id: 'frizeri',
    label: 'Frizeri i berberi',
    hubTitle: 'Frizeri i barberi',
    schemaType: 'HairSalon',
    description:
      'Pronađite najbolje frizerske salone i berbernice. Online zakazivanje termina za nekoliko sekundi.',
    shortHint: 'Frizerski salon, Barbershop, muško i žensko šišanje',
  },
  {
    id: 'kozmetika',
    label: 'Kozmetika i spa',
    hubTitle: 'Kozmetika i spa',
    schemaType: 'BeautySalon',
    description:
      'Pronađite najbolje kozmetičke, nail i spa salone. Online zakazivanje termina za nekoliko sekundi.',
    shortHint: 'Kozmetički salon, nokti, masaže, spa i wellness tretmani',
  },
  {
    id: 'grumeri',
    label: 'Grumeri',
    hubTitle: 'Grumeri za kućne ljubimce',
    schemaType: 'LocalBusiness',
    description:
      'Pronađite provjerene grumere i salone za šišanje i njegu kućnih ljubimaca. Zakazivanje termina online.',
    shortHint: 'Šišanje, kupanje i higijenska njega kućnih ljubimaca',
  },
  {
    id: 'veterinari',
    label: 'Veterinari',
    hubTitle: 'Veterinarske stanice i ambulante',
    schemaType: 'VeterinaryCare',
    description:
      'Pronađite provjerene veterinarske ambulante i stanice. Online zakazivanje pregleda i vakcinacija.',
    shortHint: 'Veterinarske ambulante, klinike i pregledi životinja',
  },
] as const

export const SALON_CATEGORY_MAP: Record<SalonKategorija, SalonCategoryMeta> = {
  frizeri: SALON_CATEGORIES[0],
  kozmetika: SALON_CATEGORIES[1],
  grumeri: SALON_CATEGORIES[2],
  veterinari: SALON_CATEGORIES[3],
}

export const LEGACY_CATEGORY_REDIRECTS: Record<string, SalonKategorija> = {
  frizer: 'frizeri',
  'frizeri-i-berberi': 'frizeri',
  barberi: 'frizeri',
  berberi: 'frizeri',
  kozmetika: 'kozmetika',
  'kozmetika-i-spa': 'kozmetika',
  grumer: 'grumeri',
  veterinar: 'veterinari',
}

export const REGISTRATION_OCCUPATION_TO_CATEGORY: Record<string, SalonKategorija> = {
  'frizerski salon': 'frizeri',
  barbershop: 'frizeri',
  'kozmetički salon': 'kozmetika',
  'kozmeticki salon': 'kozmetika',
  'salon za nokte': 'kozmetika',
  'spa / wellness': 'kozmetika',
  grumer: 'grumeri',
  veterinar: 'veterinari',
}

export function isSalonKategorija(value: unknown): value is SalonKategorija {
  return typeof value === 'string' && (SALON_KATEGORIJA_VALUES as readonly string[]).includes(value)
}

export function normalizeSalonKategorija(value: unknown): SalonKategorija | null {
  if (typeof value !== 'string') return null
  const clean = value.trim().toLowerCase()
  if (!clean) return null
  if (isSalonKategorija(clean)) return clean
  return LEGACY_CATEGORY_REDIRECTS[clean] ?? null
}

function matchCategoryByKeywords(text: string): SalonKategorija | null {
  const t = text.trim().toLowerCase()
  if (!t) return null

  if (/(veterin|\bvet\b|ambulant|klinik.*(ps|mačk|ljubim|životinj)|pet\s*klinik)/i.test(t)) {
    return 'veterinari'
  }
  if (/(grumer|groom|šišanj.*pas|njega\s*(pas|ljubim)|nega\s*(pas|ljubim)|pet\s*salon|pasji)/i.test(t)) {
    return 'grumeri'
  }
  if (
    /(kozmet|spa|wellness|nokt|manikir|pedikir|masaž|masaz|depil|lash|trepavic|brow|obrv|šmink|smink|make.?up|estetik|facial|tretman\s*lic|beauty)/i.test(
      t,
    )
  ) {
    return 'kozmetika'
  }
  if (/(frizer|barber|berber|šišanj|sisanj|hair|kosa|frizur|fade|brada|brijanj)/i.test(t)) {
    return 'frizeri'
  }
  return null
}

export function detectCategoriesFromRegistrationInput(tipoviInput: string | string[]): {
  matched: SalonKategorija[]
  hasOther: boolean
} {
  const tokens = Array.isArray(tipoviInput)
    ? tipoviInput
    : tipoviInput
        .split(',')
        .map((x) => x.trim())
        .filter(Boolean)

  const matchedSet = new Set<SalonKategorija>()
  let hasOther = false

  for (const rawToken of tokens) {
    const clean = rawToken.trim().toLowerCase()
    if (!clean) continue
    if (clean === 'drugo' || clean === 'ostalo') {
      hasOther = true
      continue
    }
    const direct = REGISTRATION_OCCUPATION_TO_CATEGORY[clean] || normalizeSalonKategorija(clean)
    if (direct) {
      matchedSet.add(direct)
      continue
    }
    const kw = matchCategoryByKeywords(clean)
    if (kw) {
      matchedSet.add(kw)
    }
  }

  return {
    matched: Array.from(matchedSet),
    hasOther,
  }
}

export function inferSalonKategorija(
  input: {
    kategorija?: string | null
    tip?: string | null
    naziv?: string | null
    opis?: string | null
  },
  fallback: SalonKategorija = 'frizeri',
): SalonKategorija {
  const explicit = normalizeSalonKategorija(input.kategorija)
  if (explicit) return explicit

  const tipStr = (input.tip || '').trim()
  if (tipStr) {
    const { matched } = detectCategoriesFromRegistrationInput(tipStr)
    if (matched.length === 1) {
      return matched[0]
    }
    if (matched.length > 1) {
      // Ako je izabrano više tipova, provjeri da li naziv daje prednost jednoj od pronađenih kategorija
      const byName = matchCategoryByKeywords(input.naziv || '')
      if (byName && matched.includes(byName)) return byName
      return matched[0]
    }
    const fromTipKeywords = matchCategoryByKeywords(tipStr)
    if (fromTipKeywords) return fromTipKeywords
  }

  const fromName = matchCategoryByKeywords(input.naziv || '')
  if (fromName) return fromName

  const fromDesc = matchCategoryByKeywords(input.opis || '')
  if (fromDesc) return fromDesc

  return fallback
}

export function getCategoryMeta(kategorija: string | null | undefined): SalonCategoryMeta {
  const normalized = normalizeSalonKategorija(kategorija) ?? 'frizeri'
  return SALON_CATEGORY_MAP[normalized]
}
