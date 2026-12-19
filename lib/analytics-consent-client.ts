'use client'

import {
  ANALYTICS_CONSENT_CHANGED_EVENT,
  ANALYTICS_CONSENT_COOKIE,
  ANALYTICS_CONSENT_MAX_AGE_SECONDS,
  AnalyticsConsentStatus,
  OPEN_COOKIE_SETTINGS_EVENT,
  getGa4MeasurementId,
} from '@/lib/ga4'

export function subscribeAnalyticsConsent(onStoreChange: () => void): () => void {
  if (typeof window === 'undefined') return () => {}
  window.addEventListener(ANALYTICS_CONSENT_CHANGED_EVENT, onStoreChange)
  return () => {
    window.removeEventListener(ANALYTICS_CONSENT_CHANGED_EVENT, onStoreChange)
  }
}

declare global {
  interface Window {
    dataLayer?: unknown[]
    gtag?: (...args: unknown[]) => void
    __tiGa4Loaded?: boolean
    __tiGa4Configured?: boolean
    [key: `ga-disable-${string}`]: boolean | undefined
  }
}

function readCookieValue(name: string): string | null {
  if (typeof document === 'undefined') return null
  const prefix = `${name}=`
  const parts = document.cookie.split(';')
  for (const rawPart of parts) {
    const part = rawPart.trim()
    if (part.startsWith(prefix)) {
      return decodeURIComponent(part.slice(prefix.length))
    }
  }
  return null
}

export function getClientAnalyticsConsent(): AnalyticsConsentStatus {
  if (typeof window === 'undefined') return 'unset'
  const cookieVal = readCookieValue(ANALYTICS_CONSENT_COOKIE)
  if (cookieVal === 'granted' || cookieVal === 'denied') {
    return cookieVal
  }
  return 'unset'
}

function persistConsentCookie(choice: 'granted' | 'denied'): void {
  if (typeof document === 'undefined') return
  const secureFlag = window.location.protocol === 'https:' ? '; Secure' : ''
  document.cookie = `${ANALYTICS_CONSENT_COOKIE}=${choice}; Path=/; Max-Age=${ANALYTICS_CONSENT_MAX_AGE_SECONDS}; SameSite=Lax${secureFlag}`
}

function expireCookieEverywhere(cookieName: string): void {
  if (typeof document === 'undefined') return
  const hostname = window.location.hostname
  const hostParts = hostname.split('.')
  const domainCandidates: Array<string | null> = [null, hostname]

  if (hostParts.length >= 2) {
    domainCandidates.push(`.${hostParts.slice(-2).join('.')}`)
  }
  if (hostParts.length >= 3) {
    domainCandidates.push(`.${hostParts.slice(-3).join('.')}`)
  }

  for (const domain of domainCandidates) {
    const domainAttr = domain ? `; Domain=${domain}` : ''
    document.cookie = `${cookieName}=; Path=/; Max-Age=0; Expires=Thu, 01 Jan 1970 00:00:00 GMT; SameSite=Lax${domainAttr}`
  }
}

export function purgeGoogleAnalyticsCookies(): void {
  if (typeof document === 'undefined') return
  const rawCookies = document.cookie.split(';')
  for (const item of rawCookies) {
    const name = item.split('=')[0]?.trim()
    if (!name) continue
    if (name === '_ga' || name.startsWith('_ga_') || name === '_gid' || name === '_gat') {
      expireCookieEverywhere(name)
    }
  }
}

export function enableGa4Runtime(measurementId: string): void {
  if (typeof window === 'undefined' || !measurementId) return
  window[`ga-disable-${measurementId}`] = false
  window.dataLayer = window.dataLayer || []

  if (typeof window.gtag !== 'function') {
    window.gtag = function gtag(...args: unknown[]) {
      window.dataLayer!.push(args)
    }
  }

  if (!window.__tiGa4Configured) {
    window.__tiGa4Configured = true
    window.gtag('consent', 'default', {
      analytics_storage: 'granted',
      ad_storage: 'denied',
      ad_user_data: 'denied',
      ad_personalization: 'denied',
    })
    window.gtag('js', new Date())
    window.gtag('config', measurementId, {
      send_page_view: false,
      allow_google_signals: false,
      allow_ad_personalization_signals: false,
    })
  }

  if (!window.__tiGa4Loaded && !document.getElementById('ti-ga4-gtag-js')) {
    window.__tiGa4Loaded = true
    const script = document.createElement('script')
    script.id = 'ti-ga4-gtag-js'
    script.async = true
    script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(measurementId)}`
    document.head.appendChild(script)
  }
}

export function applyAnalyticsConsent(choice: 'granted' | 'denied'): void {
  if (typeof window === 'undefined') return
  const measurementId = getGa4MeasurementId()
  persistConsentCookie(choice)

  if (choice === 'granted') {
    if (measurementId) {
      if (typeof window.gtag === 'function' && window.__tiGa4Configured) {
        window[`ga-disable-${measurementId}`] = false
        window.gtag('consent', 'update', {
          analytics_storage: 'granted',
          ad_storage: 'denied',
          ad_user_data: 'denied',
          ad_personalization: 'denied',
        })
        if (!window.__tiGa4Loaded && !document.getElementById('ti-ga4-gtag-js')) {
          enableGa4Runtime(measurementId)
        }
      } else {
        enableGa4Runtime(measurementId)
      }
    }
  } else {
    if (measurementId) {
      window[`ga-disable-${measurementId}`] = true
    }
    if (typeof window.gtag === 'function') {
      window.gtag('consent', 'update', {
        analytics_storage: 'denied',
        ad_storage: 'denied',
        ad_user_data: 'denied',
        ad_personalization: 'denied',
      })
    }
    purgeGoogleAnalyticsCookies()
  }

  window.dispatchEvent(
    new CustomEvent<{ consent: 'granted' | 'denied' }>(ANALYTICS_CONSENT_CHANGED_EVENT, {
      detail: { consent: choice },
    }),
  )
}

export function openCookieSettingsModal(): void {
  if (typeof window === 'undefined') return
  window.dispatchEvent(new CustomEvent(OPEN_COOKIE_SETTINGS_EVENT))
}
