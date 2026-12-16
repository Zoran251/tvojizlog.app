'use client'

import React, { useMemo, useState } from 'react'
import {
  buildSalonCanonicalPath,
  buildSalonPublicUrl,
  CANONICAL_SITE_URL,
  getPublicSiteBase,
} from '@/lib/public-site-url'
import { getCategoryMeta } from '@/lib/salon-categories'
import {
  buildSalonOgImageUrl,
  buildSalonSeoDescription,
  buildSalonSeoTitle,
  buildSalonShareMessage,
  resolveSalonOccupationLabel,
  type SalonSeoServiceItem,
} from '@/lib/salon-seo'
import type { DashboardStyles } from '../types'

interface SalonSeoPreviewData {
  naziv: string
  tip?: string | null
  opis?: string | null
  grad?: string | null
  logo_url?: string | null
  boja_primarna?: string | null
  boja_sekundarna?: string | null
  boja_akcent?: string | null
  usluge?: SalonSeoServiceItem[]
}

interface StranicaTabProps {
  styles: DashboardStyles
  resolvedSlug: string
  kategorija?: string | null
  salonSeo?: SalonSeoPreviewData
  onOpenNalog?: () => void
  qrLoading: boolean
  qrError: string
  qrDataUrl: string
  qrSvg: string
  preuzmiQrPng: () => void
  preuzmiQrSvg: () => void
}

function getInitials(name: string): string {
  const parts = (name || '').trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return 'TI'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return `${parts[0][0] || ''}${parts[1][0] || ''}`.toUpperCase()
}

export default function StranicaTab({
  styles,
  resolvedSlug,
  kategorija,
  salonSeo,
  onOpenNalog,
  qrLoading,
  qrError,
  qrDataUrl,
  qrSvg,
  preuzmiQrPng,
  preuzmiQrSvg,
}: StranicaTabProps) {
  const { gold, goldFaint, goldBorder, muted, text, cardStyle, btnGold, btnOutline } = styles
  const [kopirano, setKopirano] = useState<'link' | 'message' | null>(null)
  const [manualUrl, setManualUrl] = useState('')
  const [previewMode, setPreviewMode] = useState<'social' | 'google'>('social')

  const siteBase = getPublicSiteBase()
  const catMeta = getCategoryMeta(kategorija)
  const canonicalPath = resolvedSlug
    ? buildSalonCanonicalPath({ slug: resolvedSlug, kategorija: catMeta.id })
    : ''
  const fullSalonUrl = resolvedSlug ? buildSalonPublicUrl(resolvedSlug, siteBase, catMeta.id) : ''
  const canonicalProdUrl = canonicalPath ? `${CANONICAL_SITE_URL}${canonicalPath}` : CANONICAL_SITE_URL

  const seoInput = useMemo(
    () => ({
      naziv: salonSeo?.naziv || 'Moj Salon',
      slug: resolvedSlug,
      kategorija: catMeta.id,
      tip: salonSeo?.tip ?? null,
      opis: salonSeo?.opis ?? null,
      grad: salonSeo?.grad ?? null,
      logo_url: salonSeo?.logo_url ?? null,
      boja_primarna: salonSeo?.boja_primarna ?? null,
      boja_sekundarna: salonSeo?.boja_sekundarna ?? null,
      boja_akcent: salonSeo?.boja_akcent ?? null,
    }),
    [catMeta.id, resolvedSlug, salonSeo],
  )

  const servicesList = useMemo(() => salonSeo?.usluge || [], [salonSeo?.usluge])
  const { occupation } = useMemo(() => resolveSalonOccupationLabel(seoInput), [seoInput])
  const seoTitle = useMemo(() => buildSalonSeoTitle(seoInput), [seoInput])
  const seoDescription = useMemo(
    () => buildSalonSeoDescription(seoInput, servicesList),
    [seoInput, servicesList],
  )
  const shareMessage = useMemo(
    () => buildSalonShareMessage(seoInput, fullSalonUrl || canonicalProdUrl, servicesList),
    [canonicalProdUrl, fullSalonUrl, seoInput, servicesList],
  )
  const relativeOgUrl = useMemo(() => {
    if (!resolvedSlug) return ''
    return buildSalonOgImageUrl(seoInput, resolvedSlug, siteBase)
  }, [resolvedSlug, seoInput, siteBase])

  const topServices = useMemo(
    () =>
      Array.from(new Set(servicesList.map((u) => (u.naziv || '').trim()).filter(Boolean))).slice(0, 3),
    [servicesList],
  )

  const accentHex = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test((salonSeo?.boja_primarna || '').trim())
    ? (salonSeo?.boja_primarna || '').trim()
    : gold

  const nedostajeLogo = !salonSeo?.logo_url?.trim()
  const nedostajeOpis = !salonSeo?.opis?.trim()

  const kopirajTekst = async (tekst: string, tip: 'link' | 'message') => {
    if (!tekst) return
    try {
      await navigator.clipboard.writeText(tekst)
      setManualUrl('')
      setKopirano(tip)
      window.setTimeout(() => setKopirano(null), 2400)
    } catch {
      setManualUrl(tekst)
    }
  }

  const podijeliIzlog = async () => {
    if (!fullSalonUrl) return
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: seoTitle,
          text: seoDescription,
          url: fullSalonUrl,
        })
        return
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return
      }
    }
    await kopirajTekst(shareMessage, 'message')
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      <div style={cardStyle}>
        <h3 style={{ fontSize: '15px', fontWeight: 500, color: text, marginBottom: '16px' }}>
          Tvoja javna stranica
        </h3>
        <div
          style={{
            background: goldFaint,
            border: `0.5px solid ${goldBorder}`,
            borderRadius: '12px',
            padding: '16px',
            marginBottom: '16px',
          }}
        >
          <div style={{ fontSize: '11px', color: muted, marginBottom: '6px', letterSpacing: '0.06em' }}>
            KANONSKI SEO LINK
          </div>
          <div style={{ fontSize: '15px', color: gold, fontWeight: 500, wordBreak: 'break-all' }}>
            {fullSalonUrl || '…'}
          </div>
          {canonicalPath ? (
            <div style={{ fontSize: '12px', color: muted, marginTop: '8px', wordBreak: 'break-all' }}>
              <span>{catMeta.label}</span>
              <span aria-hidden="true"> · </span>
              <span>{canonicalPath}</span>
            </div>
          ) : null}
          {!process.env.NEXT_PUBLIC_SITE_URL?.trim() &&
          typeof window !== 'undefined' &&
          (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1') ? (
            <p style={{ fontSize: 11, color: 'rgba(245,240,232,.35)', marginTop: 8, lineHeight: 1.45 }}>
              Lokalni prikaz: QR i kopirani link koriste localhost. Za produkciju dodaj u Vercel (ili .env.local)
              varijablu <code style={{ color: gold }}>NEXT_PUBLIC_SITE_URL</code> punim URL-om (npr.{' '}
              https://www.tvojizlog.app).
            </p>
          ) : null}
        </div>
        <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', alignItems: 'center' }}>
          <button
            type="button"
            style={{ ...btnGold, whiteSpace: 'nowrap', minHeight: '40px' }}
            disabled={!resolvedSlug}
            onClick={() => void kopirajTekst(fullSalonUrl, 'link')}
          >
            {kopirano === 'link' ? '✓ Link kopiran' : 'Kopiraj link'}
          </button>
          <button
            type="button"
            style={{ ...btnOutline, whiteSpace: 'nowrap', minHeight: '40px' }}
            disabled={!resolvedSlug}
            onClick={() => void kopirajTekst(shareMessage, 'message')}
          >
            {kopirano === 'message' ? '✓ Poruka kopirana' : 'Kopiraj sa opisom'}
          </button>
          <button
            type="button"
            style={{ ...btnOutline, whiteSpace: 'nowrap', minHeight: '40px' }}
            disabled={!resolvedSlug}
            onClick={() => void podijeliIzlog()}
          >
            Podijeli izlog
          </button>
          <a
            href={canonicalPath || '#'}
            target="_blank"
            rel="noreferrer"
            style={{
              ...btnOutline,
              textDecoration: 'none',
              display: 'inline-flex',
              alignItems: 'center',
              whiteSpace: 'nowrap',
              minHeight: '40px',
              pointerEvents: resolvedSlug ? 'auto' : 'none',
              opacity: resolvedSlug ? 1 : 0.5,
            }}
          >
            Otvori stranicu →
          </a>
        </div>
        {manualUrl ? (
          <div style={{ marginTop: '12px', display: 'flex', flexDirection: 'column', gap: '6px' }}>
            <span style={{ fontSize: '11px', color: muted }}>Kopirajte ručno:</span>
            <textarea
              readOnly
              rows={3}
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
                resize: 'none',
              }}
            />
          </div>
        ) : null}
      </div>

      {/* Pregled kartice pri dijeljenju i na Google pretrazi */}
      <div style={cardStyle}>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '12px',
            flexWrap: 'wrap',
            marginBottom: '14px',
          }}
        >
          <div>
            <h3 style={{ fontSize: '15px', fontWeight: 500, color: text, margin: 0 }}>
              Pregled pri dijeljenju i na Google-u
            </h3>
            <p style={{ fontSize: '12px', color: muted, marginTop: '4px', marginBottom: 0 }}>
              Ovako izgledaju logo i opis kada pošaljete link u poruci ili ga pronađu na pretrazi.
            </p>
          </div>
          <div
            style={{
              display: 'inline-flex',
              gap: '4px',
              padding: '4px',
              borderRadius: '10px',
              background: '#111116',
              border: `0.5px solid ${goldBorder}`,
            }}
          >
            <button
              type="button"
              onClick={() => setPreviewMode('social')}
              style={{
                padding: '7px 12px',
                borderRadius: '7px',
                border: 'none',
                fontSize: '12px',
                fontWeight: 500,
                cursor: 'pointer',
                whiteSpace: 'nowrap',
                background: previewMode === 'social' ? gold : 'transparent',
                color: previewMode === 'social' ? '#0a0a0a' : muted,
                transition: 'background 0.16s, color 0.16s',
              }}
            >
              Viber / WhatsApp
            </button>
            <button
              type="button"
              onClick={() => setPreviewMode('google')}
              style={{
                padding: '7px 12px',
                borderRadius: '7px',
                border: 'none',
                fontSize: '12px',
                fontWeight: 500,
                cursor: 'pointer',
                whiteSpace: 'nowrap',
                background: previewMode === 'google' ? gold : 'transparent',
                color: previewMode === 'google' ? '#0a0a0a' : muted,
                transition: 'background 0.16s, color 0.16s',
              }}
            >
              Google pretraga
            </button>
          </div>
        </div>

        {previewMode === 'social' ? (
          <div
            style={{
              borderRadius: '12px',
              overflow: 'hidden',
              border: `0.5px solid ${goldBorder}`,
              background: '#0b0c10',
            }}
          >
            {/* Vizuelna OpenGraph 1200x630 kartica */}
            <div
              style={{
                padding: '22px',
                borderBottom: '0.5px solid rgba(255,255,255,0.08)',
                borderTop: `3px solid ${accentHex}`,
                display: 'flex',
                alignItems: 'center',
                gap: '18px',
                flexWrap: 'wrap',
              }}
            >
              <div
                style={{
                  width: 76,
                  height: 76,
                  borderRadius: '16px',
                  background: '#16171f',
                  border: `1.5px solid ${accentHex}`,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  overflow: 'hidden',
                  flexShrink: 0,
                }}
              >
                {salonSeo?.logo_url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={salonSeo.logo_url}
                    alt={seoInput.naziv}
                    style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                  />
                ) : (
                  <span
                    style={{
                      fontFamily: 'Georgia, serif',
                      fontSize: '26px',
                      fontWeight: 700,
                      color: accentHex,
                    }}
                  >
                    {getInitials(seoInput.naziv)}
                  </span>
                )}
              </div>

              <div style={{ flex: '1 1 240px', minWidth: 0 }}>
                <div style={{ fontSize: '12px', color: accentHex, fontWeight: 500, marginBottom: '4px' }}>
                  <span>{occupation}</span>
                  {seoInput.grad ? (
                    <>
                      <span aria-hidden="true"> · </span>
                      <span style={{ color: '#e6dfd3' }}>{seoInput.grad}</span>
                    </>
                  ) : null}
                </div>
                <div
                  style={{
                    fontSize: '20px',
                    fontWeight: 600,
                    color: '#f5f0e8',
                    lineHeight: 1.2,
                    marginBottom: '6px',
                  }}
                >
                  {seoInput.naziv}
                </div>
                <div style={{ fontSize: '12px', color: 'rgba(245,240,232,0.72)', lineHeight: 1.45 }}>
                  {seoDescription}
                </div>
                {topServices.length > 0 ? (
                  <div style={{ fontSize: '11px', color: muted, marginTop: '6px' }}>
                    Usluge: {topServices.join(' · ')}
                  </div>
                ) : null}
              </div>
            </div>

            {/* Meta linija ispod OG slike kakvu renderuju Viber/WhatsApp */}
            <div style={{ padding: '12px 18px', background: '#111218' }}>
              <div style={{ fontSize: '11px', color: muted, fontVariantNumeric: 'tabular-nums' }}>
                {canonicalPath ? `tvojizlog.app${canonicalPath}` : 'tvojizlog.app'}
              </div>
              <div style={{ fontSize: '13px', fontWeight: 600, color: text, marginTop: '2px' }}>
                {seoTitle}
              </div>
              <div style={{ fontSize: '12px', color: muted, marginTop: '3px', lineHeight: 1.45 }}>
                {seoDescription}
              </div>
              {relativeOgUrl ? (
                <div style={{ marginTop: '8px' }}>
                  <a
                    href={relativeOgUrl}
                    target="_blank"
                    rel="noreferrer"
                    style={{ fontSize: '11px', color: gold, textDecoration: 'underline' }}
                  >
                    Otvori generisanu karticu (1200×630 PNG) →
                  </a>
                </div>
              ) : null}
            </div>
          </div>
        ) : (
          <div
            style={{
              borderRadius: '12px',
              padding: '18px',
              border: `0.5px solid ${goldBorder}`,
              background: '#0b0c10',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '8px' }}>
              <div
                style={{
                  width: 28,
                  height: 28,
                  borderRadius: '50%',
                  overflow: 'hidden',
                  border: `0.5px solid ${goldBorder}`,
                  background: '#16171f',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                }}
              >
                {salonSeo?.logo_url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={salonSeo.logo_url}
                    alt=""
                    style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                  />
                ) : (
                  <span style={{ fontSize: '11px', fontWeight: 700, color: accentHex }}>
                    {getInitials(seoInput.naziv)}
                  </span>
                )}
              </div>
              <div style={{ minWidth: 0 }}>
                <div style={{ fontSize: '12px', color: text, fontWeight: 500 }}>{seoInput.naziv}</div>
                <div style={{ fontSize: '11px', color: muted, wordBreak: 'break-all' }}>
                  www.tvojizlog.app › {catMeta.id} › {resolvedSlug || 'vas-salon'}
                </div>
              </div>
            </div>
            <div style={{ fontSize: '16px', fontWeight: 500, color: '#9ec5ff', lineHeight: 1.35 }}>
              {seoTitle}
            </div>
            <p style={{ fontSize: '13px', color: 'rgba(245,240,232,0.78)', lineHeight: 1.5, marginTop: '6px', marginBottom: '8px' }}>
              {seoDescription}
            </p>
            <div style={{ fontSize: '11px', color: muted, fontVariantNumeric: 'tabular-nums' }}>
              Dužina opisa: {seoDescription.length} / 160 znakova
              <span aria-hidden="true"> · </span>
              Schema tip: {catMeta.schemaType} + Logo
            </div>
          </div>
        )}

        {(nedostajeLogo || nedostajeOpis) && onOpenNalog ? (
          <div
            style={{
              marginTop: '12px',
              paddingTop: '12px',
              borderTop: '0.5px solid rgba(255,255,255,0.08)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '12px',
              flexWrap: 'wrap',
            }}
          >
            <span style={{ fontSize: '12px', color: muted }}>
              {nedostajeLogo && nedostajeOpis
                ? 'Dodajte logo i opis salona da bi se uz link prikazivao vaš brend i čime se bavite.'
                : nedostajeLogo
                  ? 'Trenutno se prikazuju inicijali. Dodajte logo salona za pun vizuelni identitet uz link.'
                  : 'Dodajte kratak opis salona da pojačate Google pretragu i prikaz na mrežama.'}
            </span>
            <button
              type="button"
              onClick={onOpenNalog}
              style={{ ...btnOutline, padding: '7px 14px', fontSize: '12px', whiteSpace: 'nowrap' }}
            >
              Uredi logo i opis
            </button>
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
