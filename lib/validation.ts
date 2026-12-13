import { z } from 'zod'

export const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

export function isUuid(value: unknown): value is string {
  return typeof value === 'string' && UUID_REGEX.test(value.trim())
}

export const uuidSchema = z.string().trim().regex(UUID_REGEX, 'Neispravan identifikator.')

export const hexColorSchema = z
  .string()
  .trim()
  .regex(/^#[0-9a-fA-F]{6}$/, 'Boja mora biti u #RRGGBB formatu.')

export function sanitizeErrorMessage(err: unknown, fallback: string): string {
  if (!err || typeof err !== 'object') return fallback
  const msg = String((err as { message?: unknown }).message || '').trim()
  if (!msg) return fallback

  // Dozvoli isključivo poznate kontrolisane poslovne greške iz Postgres trigera/RPC-ova
  const businessPrefixes = [
    'RADNO_VREME:',
    'RADNO_VREME_ZAPOSLENI:',
    'PAUZA_ZAPOSLENI:',
    'SLOT_ZAUZET:',
    'Zauzet termin',
    'Nevažeći',
    'Nemate dozvolu',
  ]
  for (const prefix of businessPrefixes) {
    if (msg.includes(prefix)) {
      return msg
    }
  }

  return fallback
}

export function validatePasswordComplexity(password: string): string | null {
  if (password.length < 8) {
    return 'Lozinka mora imati najmanje 8 znakova.'
  }
  if (password.length > 128) {
    return 'Lozinka je predugačka (maksimalno 128 znakova).'
  }
  const hasLetter = /[A-Za-zČĆŽŠĐčćžšđ]/.test(password)
  const hasNumberOrSymbol = /[\d!@#$%^&*()_+\-=\[\]{};':"\\|,.<>/?`~]/.test(password)
  if (!hasLetter || !hasNumberOrSymbol) {
    return 'Lozinka mora sadržati najmanje jedno slovo i jedan broj ili specijalni znak.'
  }
  return null
}

const ALLOWED_RASTER_DATA_URL_RE =
  /^data:image\/(png|jpe?g|webp|gif|avif|bmp|heic|heif);base64,[A-Za-z0-9+/=]+$/i

export function isSafeImageUrl(value: string | null | undefined, maxLength = 2_000_000): boolean {
  if (value === null || value === undefined || value === '') return true
  if (typeof value !== 'string') return false
  const trimmed = value.trim()
  if (!trimmed) return true
  if (trimmed.length > maxLength) return false

  const lower = trimmed.toLowerCase()
  if (lower.includes('image/svg') || lower.includes('svg+xml') || lower.includes('<svg')) {
    return false
  }
  if (lower.startsWith('javascript:') || lower.startsWith('vbscript:') || lower.startsWith('data:text/')) {
    return false
  }

  if (lower.startsWith('data:')) {
    return ALLOWED_RASTER_DATA_URL_RE.test(trimmed)
  }

  if (trimmed.startsWith('/')) {
    return !trimmed.startsWith('//')
  }

  try {
    const parsed = new URL(trimmed)
    return parsed.protocol === 'https:'
  } catch {
    return false
  }
}

export const contactSchema = z.object({
  ime: z.string().trim().min(2, 'Unesite ime (najmanje 2 znaka).').max(120, 'Ime je predugačko.'),
  email: z.string().trim().email('Unesite ispravnu email adresu.').max(200),
  naslov: z.string().trim().min(2, 'Unesite naslov (najmanje 2 znaka).').max(160, 'Naslov je predugačak.'),
  poruka: z.string().trim().min(5, 'Poruka je prekratka.').max(3000, 'Poruka može imati najviše 3000 znakova.'),
})

export const publicTerminBookingSchema = z.object({
  salon_id: uuidSchema,
  usluga_id: uuidSchema,
  zaposleni_id: uuidSchema.nullable().optional(),
  ime_klijenta: z.string().trim().min(2, 'Unesite ime i prezime.').max(120),
  telefon_klijenta: z.string().trim().min(6, 'Unesite ispravan broj telefona.').max(32),
  datum_vrijeme: z.string().trim().min(10, 'Neispravan datum i vrijeme.').max(64),
  napomena: z.string().trim().max(500).nullable().optional(),
  email_klijenta: z.string().trim().email('Neispravan email format.').max(200).optional().or(z.literal('')),
})

export const manualTerminSchema = z.object({
  salon_id: uuidSchema.optional(),
  ime_klijenta: z.string().trim().min(2, 'Unesite ime i prezime klijenta.').max(120),
  telefon_klijenta: z.string().trim().min(6, 'Unesite ispravan broj telefona.').max(32),
  usluga_id: uuidSchema,
  zaposleni_id: uuidSchema.nullable().optional(),
  datum: z.string().trim().regex(/^\d{4}-\d{2}-\d{2}$/, 'Datum mora biti u formatu YYYY-MM-DD.'),
  vreme: z.string().trim().regex(/^\d{1,2}:\d{2}$/, 'Vrijeme mora biti u formatu HH:MM.'),
  napomena: z.string().trim().max(500).nullable().optional(),
  status: z.enum(['na_cekanju', 'potvrdjen', 'potvrden']).optional(),
})

export const reviewCreateSchema = z.object({
  salon_id: uuidSchema,
  ime_klijenta: z.string().trim().min(2, 'Unesite vaše ime.').max(100),
  ocjena: z.number().int().min(1).max(5),
  komentar: z.string().trim().max(1500, 'Komentar je predugačak.').nullable().optional(),
})

export const reviewReplySchema = z.object({
  odgovor_salona: z.string().trim().min(1, 'Unesite tekst odgovora.').max(1500),
})

export const salonSlikeCreateSchema = z.object({
  slika_url: z.string().trim().min(5).refine((val) => isSafeImageUrl(val), {
    message: 'Format slike nije podržan ili nije bezbjedan.',
  }),
  opis: z.string().trim().max(300).nullable().optional(),
  redosled: z.number().int().min(0).max(1000).optional(),
})
