export const DEFAULT_GA4_MEASUREMENT_ID = 'G-YMVYP5HG07'
export const ANALYTICS_CONSENT_COOKIE = 'ti_analytics_consent'
export const ANALYTICS_CONSENT_MAX_AGE_SECONDS = 60 * 60 * 24 * 180 // 180 dana

export const ANALYTICS_CONSENT_CHANGED_EVENT = 'ti:analytics-consent-changed'
export const OPEN_COOKIE_SETTINGS_EVENT = 'ti:open-cookie-settings'

export type AnalyticsConsentStatus = 'unset' | 'granted' | 'denied'

const GA4_ID_REGEX = /^G-[A-Z0-9]{4,24}$/i

export function getGa4MeasurementId(): string | null {
  const raw = process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID?.trim()
  if (raw === 'off' || raw === 'disabled' || raw === 'false') {
    return null
  }
  const candidate = raw && raw.length > 0 ? raw : DEFAULT_GA4_MEASUREMENT_ID
  return GA4_ID_REGEX.test(candidate) ? candidate : null
}

const EXCLUDED_ANALYTICS_PREFIXES = ['/auth/callback']
const SAFE_QUERY_PARAMS = new Set(['kategorija', 'grad', 'page', 'strana'])

export function sanitizeAnalyticsPagePath(
  pathname: string,
  searchParams?: { entries(): IterableIterator<[string, string]> } | string | null,
): string | null {
  const cleanPath = (pathname || '/').split('#')[0].split('?')[0] || '/'

  if (
    EXCLUDED_ANALYTICS_PREFIXES.some(
      (prefix) => cleanPath === prefix || cleanPath.startsWith(`${prefix}/`),
    )
  ) {
    return null
  }

  if (!searchParams) {
    return cleanPath
  }

  const kept = new URLSearchParams()
  const entries =
    typeof searchParams === 'string'
      ? new URLSearchParams(searchParams).entries()
      : searchParams.entries()

  for (const [key, value] of entries) {
    if (!SAFE_QUERY_PARAMS.has(key)) continue
    const trimmed = value.trim()
    if (!trimmed || trimmed.length > 64 || trimmed.includes('@')) continue
    kept.set(key, trimmed)
  }

  const qs = kept.toString()
  return qs ? `${cleanPath}?${qs}` : cleanPath
}
