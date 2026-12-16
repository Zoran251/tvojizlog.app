import { inferSalonKategorija, normalizeSalonKategorija } from './salon-categories'

export const CANONICAL_SITE_URL = 'https://www.tvojizlog.app'

function normalizePublicOrigin(raw: string): string {
  const trimmed = raw.trim()
  if (!trimmed) return ''
  const withProto = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`
  try {
    const parsed = new URL(withProto)
    if (parsed.hostname.toLowerCase() === 'tvojizlog.app') {
      return CANONICAL_SITE_URL
    }
    return parsed.origin
  } catch {
    return trimmed.replace(/\/$/, '')
  }
}

/**
 * Javni osnovni URL (bez završnog /) za linkove salona i QR kod.
 *
 * - U pretraživaču uvijek koristi trenutni origin (`window.location.origin`),
 *   što omogućava da i u AI Studio preview okruženju (`*.run.app`) i na lokalu (`localhost`)
 *   svi generisani i kopirani linkovi rade odmah.
 * - Na serveru koristi NEXT_PUBLIC_SITE_URL ili kanonski domen.
 */
export function getPublicSiteBase(): string {
  if (typeof window !== 'undefined' && window.location?.origin) {
    return normalizePublicOrigin(window.location.origin)
  }

  const rawEnv = process.env.NEXT_PUBLIC_SITE_URL?.trim()
  if (rawEnv) {
    return normalizePublicOrigin(rawEnv)
  }

  const prodHost = process.env.VERCEL_PROJECT_PRODUCTION_URL?.trim()
  if (prodHost) {
    return normalizePublicOrigin(prodHost)
  }

  return CANONICAL_SITE_URL
}

export interface BuildSalonUrlOptions {
  base?: string
  kategorija?: string | null
  tip?: string | null
  naziv?: string | null
}

/**
 * Relativna putanja do javne stranice salona.
 * Kada je poznata kategorija (ili tip/naziv), vraća `/<kategorija>/<slug>`.
 */
export function buildSalonPublicPath(
  slug: string,
  options?: { kategorija?: string | null; tip?: string | null; naziv?: string | null } | string | null,
): string {
  const cleanSlug = slug.trim().replace(/^\/+/, '')
  if (!cleanSlug) return '/'

  let resolvedCat: string | null = null
  if (typeof options === 'string') {
    resolvedCat = normalizeSalonKategorija(options)
  } else if (options) {
    resolvedCat = options.kategorija
      ? normalizeSalonKategorija(options.kategorija)
      : options.tip || options.naziv
        ? inferSalonKategorija({ tip: options.tip, naziv: options.naziv })
        : null
  }

  return resolvedCat ? `/${resolvedCat}/${cleanSlug}` : `/${cleanSlug}`
}

export function buildSalonCanonicalPath(
  salon: {
    slug?: string | null
    kategorija?: string | null
    tip?: string | null
    naziv?: string | null
    opis?: string | null
  },
  fallbackSlug?: string,
): string {
  const cleanSlug = (salon.slug || fallbackSlug || '').trim().replace(/^\/+/, '')
  if (!cleanSlug) return '/'
  const kategorija = inferSalonKategorija(salon)
  return `/${kategorija}/${cleanSlug}`
}

export function buildSalonPublicUrl(
  slug: string,
  baseOrOptions?: string | BuildSalonUrlOptions,
  kategorija?: string | null,
): string {
  let base: string | undefined
  let pathOpts: BuildSalonUrlOptions | string | null | undefined

  if (typeof baseOrOptions === 'string' || baseOrOptions === undefined) {
    base = baseOrOptions
    pathOpts = kategorija
  } else {
    base = baseOrOptions.base
    pathOpts = baseOrOptions
  }

  const root = (base ?? getPublicSiteBase()).replace(/\/$/, '') || CANONICAL_SITE_URL
  const relPath = buildSalonPublicPath(slug, pathOpts)
  return relPath === '/' ? root : `${root}${relPath}`
}

export function publicUrl(slug: string, kategorija?: string | null): string {
  const root = getPublicSiteBase().replace(/\/$/, '') || CANONICAL_SITE_URL
  const relPath = buildSalonPublicPath(slug, kategorija)
  return relPath === '/' ? root : `${root}${relPath}`
}
