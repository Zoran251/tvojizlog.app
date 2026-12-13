import { getPublicSiteBase } from '@/lib/public-site-url'

function extractHostname(value: string | null | undefined): string | null {
  if (!value) return null
  try {
    return new URL(value).host.toLowerCase()
  } catch {
    return null
  }
}

/**
 * Provjerava Origin / Referer zaglavlje za CSRF zaštitu nad zahtjevima koji koriste cookie sesiju.
 */
export function verifySameOrigin(request: Request): boolean {
  const hostHeader =
    request.headers.get('x-forwarded-host') ||
    request.headers.get('host') ||
    ''
  const requestHost = hostHeader.split(',')[0]?.trim().toLowerCase()

  const allowedHosts = new Set<string>(['www.tvojizlog.app', 'tvojizlog.app'])
  if (requestHost) allowedHosts.add(requestHost)

  const siteHost = extractHostname(getPublicSiteBase())
  if (siteHost) allowedHosts.add(siteHost)

  const vercelUrl = process.env.VERCEL_URL?.trim()
  if (vercelUrl) {
    allowedHosts.add(vercelUrl.replace(/^https?:\/\//i, '').toLowerCase())
  }

  const origin = request.headers.get('origin')
  if (origin) {
    const originHost = extractHostname(origin)
    if (!originHost) return false
    return allowedHosts.has(originHost)
  }

  const referer = request.headers.get('referer')
  if (referer) {
    const refererHost = extractHostname(referer)
    if (!refererHost) return false
    return allowedHosts.has(refererHost)
  }

  // Ako nema ni Origin ni Referer, provjeri Fetch Metadata ako je dostupan
  const secFetchSite = request.headers.get('sec-fetch-site')?.toLowerCase()
  if (secFetchSite === 'cross-site') {
    return false
  }

  return true
}
