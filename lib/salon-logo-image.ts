import sharp from 'sharp'

function parseDataUrlImage(dataUrl: string): Buffer | null {
  const match = /^data:image\/([a-zA-Z0-9+.-]+);base64,(.+)$/i.exec(dataUrl.trim())
  if (!match) return null
  try {
    return Buffer.from(match[2], 'base64')
  } catch {
    return null
  }
}

function isAllowedRemoteUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw)
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return false
    const host = parsed.hostname.toLowerCase()
    if (
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === '0.0.0.0' ||
      host.startsWith('10.') ||
      host.startsWith('192.168.') ||
      host.startsWith('169.254.') ||
      host.endsWith('.local') ||
      host.endsWith('.internal')
    ) {
      return false
    }
    return true
  } catch {
    return false
  }
}

async function fetchRawLogoBuffer(logoUrl: string | null | undefined): Promise<Buffer | null> {
  if (!logoUrl || !logoUrl.trim()) return null
  const trimmed = logoUrl.trim()

  if (/^data:image\//i.test(trimmed)) {
    return parseDataUrlImage(trimmed)
  }

  if (isAllowedRemoteUrl(trimmed)) {
    try {
      const res = await fetch(trimmed, {
        signal: AbortSignal.timeout(3500),
        headers: { Accept: 'image/*' },
      })
      if (!res.ok) return null
      const contentType = res.headers.get('content-type') || ''
      if (contentType && !contentType.toLowerCase().startsWith('image/')) return null
      const arr = await res.arrayBuffer()
      if (arr.byteLength === 0 || arr.byteLength > 5 * 1024 * 1024) return null
      return Buffer.from(arr)
    } catch {
      return null
    }
  }

  return null
}

/**
 * Normalizuje bilo koji format logotipa salona (base64 data URL, WebP, JPG, PNG, AVIF, eksterni CDN)
 * u kvadratni PNG buffer (podrazumijevano 320x320) kompatibilan sa Satori/ImageResponse i svim društvenim mrežama.
 */
export async function resolveNormalizedLogoPng(
  logoUrl: string | null | undefined,
  size = 320,
): Promise<Buffer | null> {
  const rawBuf = await fetchRawLogoBuffer(logoUrl)
  if (!rawBuf) return null
  try {
    return await sharp(rawBuf)
      .rotate()
      .resize(size, size, { fit: 'cover', position: 'centre' })
      .png({ compressionLevel: 8 })
      .toBuffer()
  } catch {
    return null
  }
}

export async function resolveNormalizedLogoDataUri(
  logoUrl: string | null | undefined,
  size = 320,
): Promise<string | null> {
  const png = await resolveNormalizedLogoPng(logoUrl, size)
  if (!png) return null
  return `data:image/png;base64,${png.toString('base64')}`
}

function sanitizeHexColor(raw: string | null | undefined, fallback: string): string {
  const cleaned = (raw || '').trim()
  return /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(cleaned) ? cleaned : fallback
}

function extractInitials(name: string): string {
  const parts = (name || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean)
  if (parts.length === 0) return 'TI'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return `${parts[0][0] || ''}${parts[1][0] || ''}`.toUpperCase()
}

function escapeXml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
}

export async function buildFallbackMonogramPng(
  naziv: string,
  bojaPrimarna?: string | null,
  bojaSekundarna?: string | null,
  size = 400,
): Promise<Buffer> {
  const accent = sanitizeHexColor(bojaPrimarna, '#d4af37')
  const bg = sanitizeHexColor(bojaSekundarna, '#0e0e13')
  const initials = escapeXml(extractInitials(naziv))
  const fontSize = Math.round(size * 0.36)

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
    <rect width="${size}" height="${size}" rx="${Math.round(size * 0.18)}" fill="${bg}"/>
    <rect x="6" y="6" width="${size - 12}" height="${size - 12}" rx="${Math.round(size * 0.16)}" fill="none" stroke="${accent}" stroke-opacity="0.45" stroke-width="4"/>
    <text x="50%" y="54%" dominant-baseline="middle" text-anchor="middle" fill="${accent}" font-family="Georgia, serif" font-weight="700" font-size="${fontSize}">${initials}</text>
  </svg>`

  return sharp(Buffer.from(svg)).png().toBuffer()
}
