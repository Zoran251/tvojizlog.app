'use client'

import { CSSProperties, useSyncExternalStore } from 'react'
import { AnalyticsConsentStatus } from '@/lib/ga4'
import {
  applyAnalyticsConsent,
  getClientAnalyticsConsent,
  openCookieSettingsModal,
  subscribeAnalyticsConsent,
} from '@/lib/analytics-consent-client'

type CookieSettingsTriggerProps = {
  className?: string
  style?: CSSProperties
  label?: string
}

export function CookieSettingsTrigger({
  className = 'text-sm text-[#f5f0e8]/55 hover:text-[#d4af37] transition-colors cursor-pointer bg-transparent border-0 p-0',
  style,
  label = 'Podešavanja kolačića',
}: CookieSettingsTriggerProps) {
  return (
    <button
      type="button"
      onClick={openCookieSettingsModal}
      className={className}
      style={style}
    >
      {label}
    </button>
  )
}

const subscribeNoop = () => () => {}

export function PrivacyConsentControl() {
  const isClient = useSyncExternalStore(
    subscribeNoop,
    () => true,
    () => false,
  )
  const consent: AnalyticsConsentStatus = useSyncExternalStore(
    subscribeAnalyticsConsent,
    getClientAnalyticsConsent,
    () => 'unset',
  )

  const statusText = !isClient
    ? 'Učitavanje statusa…'
    : consent === 'granted'
      ? 'Prihvaćena analitika (GA4 aktivan)'
      : consent === 'denied'
        ? 'Samo neophodni kolačići (GA4 isključen)'
        : 'Nije odabrano (GA4 se ne učitava)'

  return (
    <div
      style={{
        marginTop: '14px',
        padding: '16px',
        borderRadius: '14px',
        border: '1px solid rgba(212,175,55,0.28)',
        background: 'rgba(255,255,255,0.02)',
      }}
    >
      <div style={{ fontSize: '13.5px', color: '#f5f0e8', marginBottom: '10px' }}>
        <strong>Vaš trenutni izbor za analitiku:</strong>{' '}
        <span style={{ color: '#d4af37' }}>{statusText}</span>
      </div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px' }}>
        <button
          type="button"
          onClick={() => applyAnalyticsConsent('denied')}
          style={{
            padding: '9px 14px',
            borderRadius: '10px',
            border: '1px solid rgba(245,240,232,0.28)',
            background: consent === 'denied' ? 'rgba(245,240,232,0.12)' : '#1b1b1b',
            color: '#f5f0e8',
            fontSize: '13px',
            fontWeight: 500,
            cursor: 'pointer',
          }}
        >
          Samo neophodni kolačići
        </button>
        <button
          type="button"
          onClick={() => applyAnalyticsConsent('granted')}
          style={{
            padding: '9px 14px',
            borderRadius: '10px',
            border: '1px solid rgba(212,175,55,0.6)',
            background: consent === 'granted' ? 'rgba(212,175,55,0.25)' : 'rgba(212,175,55,0.12)',
            color: '#f5f0e8',
            fontSize: '13px',
            fontWeight: 500,
            cursor: 'pointer',
          }}
        >
          Prihvati analitiku
        </button>
      </div>
    </div>
  )
}
