/** Maksimalna veličina fajla pre obrade. */
export const MAX_USLUGA_SLIKA_ULAZ_BYTES = 4 * 1024 * 1024

/** Maksimalna dužina data URL stringa za kolonu `text`. */
const MAX_DATA_URL_CHARS = 1_200_000

const BLOCKED_SVG_MIME_RE = /svg/i
const BLOCKED_SVG_EXT_RE = /\.svgz?$/i

/** Poznati rasterski sufiksi + prazan MIME (iOS/Android galerija). SVG je eksplicitno zabranjen radi zaštite od XSS-a. */
function jeVerovatnoSlikaFajl(file: File): boolean {
  const t = (file.type || '').trim().toLowerCase()
  const ime = file.name?.toLowerCase() || ''

  if (BLOCKED_SVG_MIME_RE.test(t) || BLOCKED_SVG_EXT_RE.test(ime)) {
    return false
  }

  if (t.startsWith('image/')) return true
  if (
    /\.(jpe?g|jfif|pjpeg|pjp|png|apng|gif|webp|bmp|dib|tiff?|heic|heif|avif|ico|raw|cr2|nef|arw|dng)$/i.test(
      ime,
    )
  ) {
    return true
  }
  if (!t && file.size > 0) return true
  return false
}

function bitmapToPngDataUrl(bitmap: ImageBitmap, maxEdge: number): string {
  let w = bitmap.width
  let h = bitmap.height
  const scale = Math.min(1, maxEdge / Math.max(w, h))
  w = Math.max(1, Math.round(w * scale))
  h = Math.max(1, Math.round(h * scale))
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Pregledač ne podržava obradu slike.')
  ctx.drawImage(bitmap, 0, 0, w, h)
  return canvas.toDataURL('image/png')
}

/**
 * Učitava rastersku sliku iz pregledača, smanji je i vrati PNG data URL.
 * SVG fajlovi su blokirani kako bi se spriječilo ubacivanje izvršnog XML/HTML sadržaja.
 */
export async function fileToUslugaSlikaDataUrl(
  file: File,
  opts?: { maxEdge?: number; maxBytes?: number; maxDataUrlChars?: number },
): Promise<string> {
  const maxBytes = opts?.maxBytes ?? MAX_USLUGA_SLIKA_ULAZ_BYTES
  const maxDataUrlChars = opts?.maxDataUrlChars ?? MAX_DATA_URL_CHARS

  const t = (file.type || '').trim().toLowerCase()
  const ime = file.name?.toLowerCase() || ''
  if (BLOCKED_SVG_MIME_RE.test(t) || BLOCKED_SVG_EXT_RE.test(ime)) {
    throw new Error('SVG fajlovi nisu podržani iz bezbjednosnih razloga. Koristite JPG, PNG ili WebP.')
  }

  if (file.size > maxBytes) {
    const mb = Math.max(1, Math.round(maxBytes / (1024 * 1024)))
    throw new Error(`Slika je prevelika. Maksimalno ${mb} MB prije otpremanja.`)
  }
  if (!jeVerovatnoSlikaFajl(file)) {
    throw new Error(
      'Fajl ne izgleda kao podržana slika. Probaj JPG, PNG, WebP, GIF ili HEIC/HEIF.',
    )
  }

  let bitmap: ImageBitmap | null = null
  try {
    bitmap = await createImageBitmap(file)
    try {
      let maxEdge = opts?.maxEdge ?? 720
      let out = bitmapToPngDataUrl(bitmap, maxEdge)
      while (out.length > maxDataUrlChars && maxEdge > 160) {
        maxEdge = Math.max(160, Math.round(maxEdge * 0.72))
        out = bitmapToPngDataUrl(bitmap, maxEdge)
      }
      if (out.length > maxDataUrlChars) {
        throw new Error('Slika je i poslije smanjenja prevelika. Probaj jednostavniju sliku ili manju rezoluciju.')
      }
      return out
    } finally {
      bitmap.close()
      bitmap = null
    }
  } catch (err) {
    if (err instanceof Error && err.message.includes('prevelika')) {
      throw err
    }
    // Dekodiranje u canvas ne uspeva (npr. neki HEIC u Chrome-u, TIFF, prazan MIME) — provjereni raster fallback.
  } finally {
    if (bitmap) {
      try {
        bitmap.close()
      } catch {
        /* noop */
      }
    }
  }

  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => {
      const r = reader.result
      if (typeof r !== 'string') {
        reject(new Error('Čitanje slike nije uspjelo. Probaj drugi format ili drugi pregledač.'))
        return
      }
      const lower = r.slice(0, 80).toLowerCase()
      if (lower.includes('image/svg') || lower.includes('svg+xml')) {
        reject(new Error('SVG fajlovi nisu podržani iz bezbjednosnih razloga.'))
        return
      }
      if (!r.startsWith('data:image/') && !r.startsWith('data:application/octet-stream')) {
        reject(
          new Error(
            'Pregledač nije prepoznao sliku. Sačuvaj kao JPG ili PNG pa ponovo izaberi fajl.',
          ),
        )
        return
      }
      if (r.length > maxDataUrlChars) {
        reject(new Error('Slika je prevelika za snimanje. Smanjite je ili izvezite kao manji JPG/PNG.'))
        return
      }
      resolve(r)
    }
    reader.onerror = () => reject(new Error('Čitanje fajla nije uspjelo.'))
    reader.readAsDataURL(file)
  })
}
