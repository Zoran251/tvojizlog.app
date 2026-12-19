'use client'

import { useEffect, useState, useSyncExternalStore } from 'react'
import Link from 'next/link'
import {
  AnalyticsConsentStatus,
  OPEN_COOKIE_SETTINGS_EVENT,
} from '@/lib/ga4'
import {
  applyAnalyticsConsent,
  getClientAnalyticsConsent,
  subscribeAnalyticsConsent,
} from '@/lib/analytics-consent-client'

type CookieConsentBannerProps = {
  initialConsent: AnalyticsConsentStatus
}

export function CookieConsentBanner({ initialConsent }: CookieConsentBannerProps) {
  const consent = useSyncExternalStore(
    subscribeAnalyticsConsent,
    getClientAnalyticsConsent,
    () => initialConsent,
  )
  const [manualOpen, setManualOpen] = useState(false)

  useEffect(() => {
    const onOpenSettings = () => {
      setManualOpen(true)
    }

    window.addEventListener(OPEN_COOKIE_SETTINGS_EVENT, onOpenSettings)
    return () => {
      window.removeEventListener(OPEN_COOKIE_SETTINGS_EVENT, onOpenSettings)
    }
  }, [])

  const isVisible = consent === 'unset' || manualOpen
  if (!isVisible) return null

  const handleChoice = (choice: 'granted' | 'denied') => {
    applyAnalyticsConsent(choice)
    setManualOpen(false)
  }

  return (
    <aside
      role="dialog"
      aria-live="polite"
      aria-label="Podešavanja kolačića i analitike"
      className="fixed bottom-4 left-4 right-4 z-[90] mx-auto max-w-3xl rounded-2xl border border-[#d4af37]/30 bg-[#111111]/95 p-4 sm:p-5 text-[#f5f0e8] shadow-[0_20px_50px_rgba(0,0,0,0.65)] backdrop-blur-md"
    >
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1.5 text-xs sm:text-sm leading-relaxed text-[#f5f0e8]/80">
          <div className="flex items-center justify-between gap-3">
            <p className="font-semibold text-[#f5f0e8]">
              Kolačići i privatnost
              {manualOpen && consent !== 'unset' && (
                <span className="ml-2 text-xs font-normal text-[#d4af37]">
                  ({consent === 'granted' ? 'Analitika uključena' : 'Samo neophodni kolačići'})
                </span>
              )}
            </p>
            {manualOpen && consent !== 'unset' && (
              <button
                type="button"
                onClick={() => setManualOpen(false)}
                aria-label="Zatvori podešavanja kolačića"
                className="rounded-lg px-2 py-1 text-xs text-[#f5f0e8]/60 hover:bg-white/10 hover:text-[#f5f0e8] transition-colors cursor-pointer"
              >
                Zatvori ✕
              </button>
            )}
          </div>
          <p>
            Koristimo neophodne kolačiće za prijavu i zakazivanje termina. Opcionu analitiku posjeta
            (Google Analytics 4) učitavamo isključivo ako kliknete „Prihvati analitiku“.{' '}
            <Link
              href="/privacy"
              className="text-[#d4af37] underline underline-offset-2 hover:text-[#e7c75c]"
            >
              Pravila privatnosti
            </Link>
            .
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => handleChoice('denied')}
            className="min-h-[40px] rounded-xl border border-[#f5f0e8]/25 bg-[#1b1b1b] px-4 py-2 text-xs sm:text-sm font-medium text-[#f5f0e8] hover:border-[#f5f0e8]/45 hover:bg-[#242424] transition-colors whitespace-nowrap cursor-pointer"
          >
            Samo neophodni kolačići
          </button>
          <button
            type="button"
            onClick={() => handleChoice('granted')}
            className="min-h-[40px] rounded-xl border border-[#d4af37]/60 bg-[#d4af37]/15 px-4 py-2 text-xs sm:text-sm font-medium text-[#f5f0e8] hover:border-[#d4af37] hover:bg-[#d4af37]/25 transition-colors whitespace-nowrap cursor-pointer"
          >
            Prihvati analitiku
          </button>
        </div>
      </div>
    </aside>
  )
}
