export const CANONICAL_SITE_URL = 'https://tvojizlog.app'

function normalizePublicOrigin(raw: string): string {
  const trimmed = raw.trim()
  if (!trimmed) return ''
  const withProto = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`
  try {
    const parsed = new URL(withProto)
    if (parsed.hostname.toLowerCase() === 'www.tvojizlog.app') {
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

export function buildSalonPublicUrl(slug: string, base?: string): string {
  const cleanSlug = slug.trim().replace(/^\/+/, '')
  const root = (base ?? getPublicSiteBase()).replace(/\/$/, '') || CANONICAL_SITE_URL
  return `${root}/${cleanSlug}`
}

export function publicUrl(slug: string): string {
  const cleanSlug = slug.trim().replace(/^\/+/, '')
  const root = getPublicSiteBase().replace(/\/$/, '') || CANONICAL_SITE_URL
  return cleanSlug ? `${root}/${cleanSlug}` : root
}
