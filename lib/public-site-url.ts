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

function isLocalHostname(hostname: string): boolean {
  const h = hostname.toLowerCase()
  return h === 'localhost' || h === '127.0.0.1' || h === '0.0.0.0' || h === '::1'
}

/**
 * Javni osnovni URL (bez završnog /) za linkove salona i QR kod.
 *
 * - U pregledaču na javnom domenu (npr. `https://tvojizlog.app`) koristi aktuelni origin.
 * - Na localhostu koristi `NEXT_PUBLIC_SITE_URL` ako je postavljen, ili aktuelni origin.
 * - Na serveru koristi `NEXT_PUBLIC_SITE_URL`, zatim `VERCEL_PROJECT_PRODUCTION_URL`,
 *   pa kanonski domen `https://tvojizlog.app`.
 */
export function getPublicSiteBase(): string {
  const rawEnv = process.env.NEXT_PUBLIC_SITE_URL?.trim()

  if (typeof window !== 'undefined' && window.location?.origin) {
    if (!isLocalHostname(window.location.hostname)) {
      return normalizePublicOrigin(window.location.origin)
    }
    if (rawEnv) {
      return normalizePublicOrigin(rawEnv)
    }
    return window.location.origin
  }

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

