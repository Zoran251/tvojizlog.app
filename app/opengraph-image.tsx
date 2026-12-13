import fs from 'node:fs'
import path from 'node:path'
import { ImageResponse } from 'next/og'

export const alt = 'Tvoj Izlog - Tvoj biznis zaslužuje izlog.'
export const size = {
  width: 1200,
  height: 630,
}
export const contentType = 'image/png'

function loadLogoDataUrl(): string | null {
  try {
    const filePath = path.join(
      process.cwd(),
      'public/assets/aistudio/Gemini_Generated_Image_erygh3erygh3eryg_c9e830bd.jpeg',
    )
    const buf = fs.readFileSync(filePath)
    return `data:image/jpeg;base64,${buf.toString('base64')}`
  } catch {
    return null
  }
}

export default function OpenGraphImage() {
  const logoDataUrl = loadLogoDataUrl()

  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          background: '#08090b',
          color: '#f6d778',
          fontFamily: 'Georgia, serif',
        }}
      >
        {logoDataUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={logoDataUrl}
            alt="Tvoj Izlog"
            style={{
              width: '100%',
              height: '100%',
              objectFit: 'contain',
            }}
          />
        ) : (
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              textAlign: 'center',
              gap: 20,
            }}
          >
            <div style={{ fontSize: 148, fontWeight: 700, color: '#f7d879' }}>TI</div>
            <div style={{ fontSize: 64, fontWeight: 700, letterSpacing: 8, color: '#f7d879' }}>
              TVOJ IZLOG
            </div>
            <div style={{ fontSize: 30, color: '#e2bd5b' }}>Tvoj biznis zaslužuje izlog. • tvojizlog.app</div>
          </div>
        )}
      </div>
    ),
    size,
  )
}
