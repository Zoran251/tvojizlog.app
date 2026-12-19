'use client'

import { useEffect, useRef, useSyncExternalStore } from 'react'
import { usePathname, useSearchParams } from 'next/navigation'
import {
  AnalyticsConsentStatus,
  getGa4MeasurementId,
  sanitizeAnalyticsPagePath,
} from '@/lib/ga4'
import {
  enableGa4Runtime,
  getClientAnalyticsConsent,
  subscribeAnalyticsConsent,
} from '@/lib/analytics-consent-client'

type GaRouteTrackerProps = {
  initialConsent: AnalyticsConsentStatus
}

export function GaRouteTracker({ initialConsent }: GaRouteTrackerProps) {
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const consent = useSyncExternalStore(
    subscribeAnalyticsConsent,
    getClientAnalyticsConsent,
    () => initialConsent,
  )
  const lastTrackedPathRef = useRef<string | null>(null)
  const measurementId = getGa4MeasurementId()
  const searchKey = searchParams?.toString() ?? ''

  useEffect(() => {
    if (!measurementId) return
    if (consent !== 'granted') {
      lastTrackedPathRef.current = null
      return
    }

    if (!window.__tiGa4Configured) {
      enableGa4Runtime(measurementId)
    }

    const safePath = sanitizeAnalyticsPagePath(pathname || '/', searchParams)
    if (!safePath) return
    if (lastTrackedPathRef.current === safePath) return

    const timer = window.setTimeout(() => {
      if (getClientAnalyticsConsent() !== 'granted') return
      if (window[`ga-disable-${measurementId}`]) return
      if (lastTrackedPathRef.current === safePath) return
      if (typeof window.gtag !== 'function') return

      lastTrackedPathRef.current = safePath
      window.gtag('event', 'page_view', {
        page_path: safePath,
        page_location: `${window.location.origin}${safePath}`,
        page_title: document.title,
      })
    }, 0)

    return () => {
      window.clearTimeout(timer)
    }
  }, [consent, measurementId, pathname, searchKey, searchParams])

  return null
}
