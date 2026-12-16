import { normalizeSalonKategorija } from './salon-categories'

/** Sprječava open-redirect; dozvoljava samo relativne putanje na istom sajtu. */
export function getSafeNextPath(raw: string | null | undefined): string {
  if (typeof raw !== 'string' || raw.length === 0) return '/'
  const path = raw.split('?')[0].split('#')[0]
  if (!path.startsWith('/') || path.startsWith('//')) return '/'
  return path
}

/** Provjerava da li je putanja javna stranica salona (`/salon/slug` ili `/<kategorija>/<slug>`). */
export function isSalonPublicPath(path: string): boolean {
  const clean = path.trim().split('?')[0].split('#')[0]
  if (clean.startsWith('/salon/')) {
    return clean.slice('/salon/'.length).replace(/^\/+|\/+$/g, '').length > 0
  }
  const parts = clean.replace(/^\/+|\/+$/g, '').split('/')
  if (parts.length === 2 && normalizeSalonKategorija(parts[0]) !== null && parts[1].length > 0) {
    return true
  }
  return false
}

/** Iz putanje tipa `/salon/moj-slug` ili `/frizeri/moj-slug` izvlači slug salona. */
export function parseSalonSlugFromPath(path: string): string | null {
  const clean = path.trim().split('?')[0].split('#')[0]
  const legacyMatch = clean.match(/^\/salon\/([^/?#]+)/)
  if (legacyMatch) return decodeURIComponent(legacyMatch[1])

  const parts = clean.replace(/^\/+|\/+$/g, '').split('/')
  if (parts.length === 2 && normalizeSalonKategorija(parts[0]) !== null && parts[1]) {
    return decodeURIComponent(parts[1])
  }
  return null
}
