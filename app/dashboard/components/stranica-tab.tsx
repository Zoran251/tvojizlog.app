'use client'

import React, { useState } from 'react'
import { buildSalonCanonicalPath, buildSalonPublicUrl, getPublicSiteBase } from '@/lib/public-site-url'
import { getCategoryMeta } from '@/lib/salon-categories'
import type { DashboardStyles } from '../types'

interface StranicaTabProps {
  styles: DashboardStyles
  resolvedSlug: string
  kategorija?: string | null
  qrLoading: boolean
  qrError: string
  qrDataUrl: string
  qrSvg: string
  preuzmiQrPng: () => void
  preuzmiQrSvg: () => void
}

export default function StranicaTab({
  styles,
  resolvedSlug,
  kategorija,
  qrLoading,
  qrError,
  qrDataUrl,
  qrSvg,
  preuzmiQrPng,
  preuzmiQrSvg,
}: StranicaTabProps) {
  const { gold, goldFaint, goldBorder, muted, text, cardStyle, btnGold, btnOutline } = styles
  const [kopirano, setKopirano] = useState(false)
  const [manualUrl, setManualUrl] = useState('')

  const siteBase = getPublicSiteBase()
  const catMeta = getCategoryMeta(kategorija)
  const canonicalPath = resolvedSlug
    ? buildSalonCanonicalPath({ slug: resolvedSlug, kategorija: catMeta.id })
    : ''
  const fullSalonUrl = resolvedSlug ? buildSalonPublicUrl(resolvedSlug, siteBase, catMeta.id) : ''

  const kopirajLink = async () => {
    if (!fullSalonUrl) return
    try {
      await navigator.clipboard.writeText(fullSalonUrl)
      setManualUrl('')
      setKopirano(true)
      window.setTimeout(() => setKopirano(false), 2200)
    } catch {
      setManualUrl(fullSalonUrl)
    }
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      <div style={cardStyle}>
        <h3 style={{ fontSize: '15px', fontWeight: 500, color: text, marginBottom: '16px' }}>Tvoja javna stranica</h3>
        <div style={{ background: goldFaint, border: `0.5px solid ${goldBorder}`, borderRadius: '12px', padding: '16px', marginBottom: '16px' }}>
          <div style={{ fontSize: '11px', color: muted, marginBottom: '6px' }}>TVOJ SEO LINK</div>
          <div style={{ fontSize: '15px', color: gold, fontWeight: 500, wordBreak: 'break-all' }}>
            {fullSalonUrl || '…'}
          </div>
          {canonicalPath ? (
            <div style={{ fontSize: '12px', color: muted, marginTop: '8px', wordBreak: 'break-all' }}>
              SEO kategorija: <span style={{ color: text }}>{catMeta.label}</span>{' '}
              <span style={{ color: muted }}>({canonicalPath})</span>
            </div>
          ) : null}
          {!process.env.NEXT_PUBLIC_SITE_URL?.trim() && typeof window !== 'undefined' && (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1') ? (
            <p style={{ fontSize: 11, color: 'rgba(245,240,232,.35)', marginTop: 8, lineHeight: 1.45 }}>
              Lokalni prikaz: QR i kopirani link koriste localhost. Za produkciju dodaj u Vercel (ili .env.local) varijablu{' '}
              <code style={{ color: gold }}>NEXT_PUBLIC_SITE_URL</code> punim URL-om (npr. https://www.tvojizlog.app).
            </p>
          ) : null}
        </div>
        <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', alignItems: 'center' }}>
          <button
            type="button"
            style={btnGold}
            disabled={!resolvedSlug}
            onClick={() => void kopirajLink()}
          >
            {kopirano ? '✓ Link kopiran' : 'Kopiraj link'}
          </button>
          <a
            href={canonicalPath || '#'}
            target="_blank"
            rel="noreferrer"
            style={{
              ...btnOutline,
              textDecoration: 'none',
              display: 'inline-block',
              pointerEvents: resolvedSlug ? 'auto' : 'none',
              opacity: resolvedSlug ? 1 : 0.5,
            }}
          >
            Otvori stranicu →
          </a>
        </div>
        {manualUrl ? (
          <div style={{ marginTop: '12px', display: 'flex', flexDirection: 'column', gap: '6px' }}>
            <span style={{ fontSize: '11px', color: muted }}>Kopirajte link ručno:</span>
            <input
              type="text"
              readOnly
              value={manualUrl}
              onFocus={(e) => e.currentTarget.select()}
              style={{
                width: '100%',
                background: '#1a1a1a',
                border: `0.5px solid ${goldBorder}`,
                borderRadius: '10px',
                padding: '10px 12px',
                fontSize: '13px',
                color: text,
              }}
            />
          </div>
        ) : null}
      </div>
      <div style={cardStyle}>
        <h3 style={{ fontSize: '15px', fontWeight: 500, color: text, marginBottom: '16px' }}>QR kod</h3>
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: '24px', flexWrap: 'wrap' }}>
          <div
            style={{
              width: 132,
              height: 132,
              flexShrink: 0,
              background: '#fff',
              borderRadius: 12,
              padding: 6,
              border: `0.5px solid ${goldBorder}`,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            {qrLoading ? (
              <span style={{ fontSize: 12, color: muted }}>Generisanje…</span>
            ) : qrError ? (
              <span style={{ fontSize: 11, color: '#ff8a8a', textAlign: 'center', padding: 4 }}>{qrError}</span>
            ) : qrDataUrl ? (
              // eslint-disable-next-line @next/next/no-img-element -- generisan QR kao data URL
              <img src={qrDataUrl} alt={`QR kod za ${resolvedSlug}`} width={120} height={120} style={{ display: 'block' }} />
            ) : (
              <span style={{ fontSize: 12, color: muted }}>Nema sluga</span>
            )}
          </div>
          <div style={{ minWidth: 0, flex: '1 1 200px' }}>
            <p style={{ fontSize: '13px', color: muted, lineHeight: 1.7, marginBottom: '14px' }}>
              Odštampaj QR kod i postavi ga na vidno mjesto.
              <br />
              Klijenti skeniranjem dolaze direktno na tvoju stranicu (isti link kao gore).
            </p>
            <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
              <button type="button" style={btnGold} disabled={!qrDataUrl || qrLoading} onClick={preuzmiQrPng}>
                Preuzmi PNG
              </button>
              <button type="button" style={btnOutline} disabled={!qrSvg || qrLoading} onClick={preuzmiQrSvg}>
                Preuzmi SVG
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
