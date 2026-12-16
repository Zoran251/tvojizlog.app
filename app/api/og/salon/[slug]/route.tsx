import { ImageResponse } from 'next/og'
import { NextResponse } from 'next/server'
import { getPublicSalonPageBundle } from '@/lib/public-salon-bundle'
import { resolveNormalizedLogoDataUri } from '@/lib/salon-logo-image'
import { buildSalonSeoDescription, resolveSalonOccupationLabel } from '@/lib/salon-seo'
import { inferSalonKategorija } from '@/lib/salon-categories'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const CARD_WIDTH = 1200
const CARD_HEIGHT = 630

function sanitizeHex(raw: string | null | undefined, fallback: string): string {
  const cleaned = (raw || '').trim()
  return /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(cleaned) ? cleaned : fallback
}

function getInitials(naziv: string): string {
  const words = (naziv || '').trim().split(/\s+/).filter(Boolean)
  if (words.length === 0) return 'TI'
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase()
  return `${words[0][0] || ''}${words[1][0] || ''}`.toUpperCase()
}

export async function GET(
  _req: Request,
  context: { params: Promise<{ slug: string }> },
) {
  const { slug } = await context.params
  const cleanSlug = decodeURIComponent(slug || '').trim().toLowerCase()
  if (!cleanSlug) {
    return new NextResponse('Not found', { status: 404 })
  }

  const bundle = await getPublicSalonPageBundle(cleanSlug)
  if (!bundle.salon) {
    return new NextResponse('Salon not found', { status: 404 })
  }

  const { salon, usluge, recenzije } = bundle
  const category = inferSalonKategorija(salon)
  const { occupation } = resolveSalonOccupationLabel(salon)
  const description = buildSalonSeoDescription(salon, usluge)
  const accentColor = sanitizeHex(salon.boja_primarna, '#d4af37')
  const logoDataUri = await resolveNormalizedLogoDataUri(salon.logo_url, 320)

  const activeServices = Array.from(
    new Set(usluge.map((u) => (u.naziv || '').trim()).filter(Boolean)),
  ).slice(0, 3)

  const avgRating =
    recenzije.length > 0
      ? (recenzije.reduce((sum, r) => sum + Number(r.ocjena || 0), 0) / recenzije.length).toFixed(1)
      : null

  const cleanCanonUrl = `tvojizlog.app/${category}/${salon.slug || cleanSlug}`
  const titleFontSize = salon.naziv.length > 26 ? 50 : salon.naziv.length > 18 ? 58 : 66
  const initials = getInitials(salon.naziv)

  const response = new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          background: 'linear-gradient(135deg, #09090d 0%, #111218 55%, #0c0c10 100%)',
          color: '#f5f0e8',
          padding: '54px 64px',
          fontFamily: 'sans-serif',
          position: 'relative',
        }}
      >
        {/* Suptilni akcentni obrub na vrhu kartice */}
        <div
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            height: 6,
            background: accentColor,
            display: 'flex',
          }}
        />

        {/* Srednji glavni sadržaj: Logo + Podaci */}
        <div
          style={{
            display: 'flex',
            flexDirection: 'row',
            alignItems: 'center',
            gap: 44,
            flex: 1,
          }}
        >
          {/* Okvir za logo salona */}
          <div
            style={{
              width: 210,
              height: 210,
              borderRadius: 34,
              background: '#15161d',
              border: `2px solid ${accentColor}`,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              overflow: 'hidden',
              flexShrink: 0,
            }}
          >
            {logoDataUri ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={logoDataUri}
                alt={salon.naziv}
                style={{
                  width: '100%',
                  height: '100%',
                  objectFit: 'cover',
                }}
              />
            ) : (
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: 74,
                  fontWeight: 700,
                  color: accentColor,
                  fontFamily: 'Georgia, serif',
                }}
              >
                {initials}
              </div>
            )}
          </div>

          {/* Tekstualni blok: Djelatnost, Naziv, Opis */}
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'center',
              flex: 1,
              gap: 14,
              minWidth: 0,
            }}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 12,
                fontSize: 22,
                color: accentColor,
                fontWeight: 600,
                letterSpacing: 0.4,
              }}
            >
              <span>{occupation}</span>
              {salon.grad ? <span style={{ color: '#6b675e' }}>·</span> : null}
              {salon.grad ? <span style={{ color: '#e6dfd3' }}>{salon.grad}</span> : null}
            </div>

            <div
              style={{
                display: 'flex',
                fontSize: titleFontSize,
                fontWeight: 700,
                lineHeight: 1.08,
                color: '#f5f0e8',
                letterSpacing: -0.8,
              }}
            >
              {salon.naziv}
            </div>

            <div
              style={{
                display: 'flex',
                fontSize: 24,
                lineHeight: 1.42,
                color: '#c7c1b5',
                maxWidth: 820,
              }}
            >
              {description}
            </div>

            {activeServices.length > 0 ? (
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 10,
                  fontSize: 19,
                  color: '#9b9589',
                  marginTop: 4,
                }}
              >
                <span style={{ color: accentColor, fontWeight: 600 }}>Usluge:</span>
                <span>{activeServices.join('  ·  ')}</span>
              </div>
            ) : null}
          </div>
        </div>

        {/* Donja traka: URL salona + Tvoj Izlog */}
        <div
          style={{
            display: 'flex',
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            borderTop: '1px solid rgba(255,255,255,0.12)',
            paddingTop: 22,
            fontSize: 20,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, color: accentColor, fontWeight: 600 }}>
            <span>{cleanCanonUrl}</span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 18, color: '#9b9589' }}>
            {avgRating ? (
              <span style={{ color: '#f5f0e8', fontWeight: 600 }}>
                Ocjena {avgRating}/5 ({recenzije.length})
              </span>
            ) : null}
            {avgRating ? <span>·</span> : null}
            <span>Online zakazivanje termina</span>
          </div>
        </div>
      </div>
    ),
    {
      width: CARD_WIDTH,
      height: CARD_HEIGHT,
    },
  )

  response.headers.set('Cache-Control', 'public, max-age=3600, stale-while-revalidate=86400')
  response.headers.set('X-Robots-Tag', 'index, follow')
  return response
}
