import { buildSalonCanonicalPath, CANONICAL_SITE_URL } from './public-site-url'
import { getCategoryMeta, inferSalonKategorija, type SalonKategorija } from './salon-categories'

export interface SalonSeoInput {
  id?: string
  naziv: string
  slug?: string | null
  kategorija?: string | null
  tip?: string | null
  opis?: string | null
  grad?: string | null
  adresa?: string | null
  logo_url?: string | null
  boja_primarna?: string | null
  boja_sekundarna?: string | null
  boja_akcent?: string | null
  boja_font?: string | null
}

export interface SalonSeoServiceItem {
  naziv: string
  opis?: string | null
}

function cleanText(raw: string | null | undefined): string {
  return (raw || '').replace(/\s+/g, ' ').trim()
}

function truncateAtWord(text: string, maxLen: number): string {
  if (text.length <= maxLen) return text
  const cut = text.slice(0, Math.max(0, maxLen - 1))
  const lastSpace = cut.lastIndexOf(' ')
  const base = lastSpace > maxLen * 0.55 ? cut.slice(0, lastSpace) : cut
  return `${base.replace(/[.,;:\-–\s]+$/, '')}…`
}

export function resolveSalonOccupationLabel(salon: Pick<SalonSeoInput, 'kategorija' | 'tip' | 'naziv' | 'opis'>): {
  category: SalonKategorija
  categoryLabel: string
  occupation: string
} {
  const category = inferSalonKategorija(salon)
  const catMeta = getCategoryMeta(category)

  const tipParts = cleanText(salon.tip)
    .split(',')
    .map((p) => p.trim())
    .filter((p) => p && !/^(drugo|ostalo)$/i.test(p))

  const occupation = tipParts.length > 0 ? tipParts.slice(0, 2).join(' · ') : catMeta.label

  return {
    category,
    categoryLabel: catMeta.label,
    occupation,
  }
}

export function buildSalonSeoTitle(salon: SalonSeoInput): string {
  const { categoryLabel } = resolveSalonOccupationLabel(salon)
  const naziv = cleanText(salon.naziv) || 'Salon'
  const grad = cleanText(salon.grad)
  const locationPart = grad ? ` · ${grad}` : ''
  const full = `${naziv} — ${categoryLabel}${locationPart} | Tvoj Izlog`
  if (full.length <= 68) return full
  const compact = `${naziv}${locationPart} | ${categoryLabel}`
  if (compact.length <= 68) return compact
  return `${truncateAtWord(naziv, 44)} | Tvoj Izlog`
}

export function buildSalonSeoDescription(
  salon: SalonSeoInput,
  usluge: SalonSeoServiceItem[] = [],
): string {
  const { occupation } = resolveSalonOccupationLabel(salon)
  const naziv = cleanText(salon.naziv) || 'Salon'
  const grad = cleanText(salon.grad)
  const customOpis = cleanText(salon.opis)

  const serviceNames = Array.from(
    new Set(
      usluge
        .map((u) => cleanText(u.naziv))
        .filter(Boolean),
    ),
  ).slice(0, 3)

  const contextLead = `${naziv} (${occupation}${grad ? `, ${grad}` : ''})`

  if (customOpis) {
    // Ako vlasnički opis već pominje zanimanje/naziv ili je dovoljno bogat, sačuvaj ga uz kontekst
    const mentionsOccupation =
      occupation
        .toLowerCase()
        .split(/[·,\s]+/)
        .some((w) => w.length >= 4 && customOpis.toLowerCase().includes(w)) ||
      customOpis.toLowerCase().includes(naziv.toLowerCase())

    const base = mentionsOccupation
      ? `${customOpis}${grad && !customOpis.toLowerCase().includes(grad.toLowerCase()) ? ` (${grad})` : ''}`
      : `${contextLead}: ${customOpis}`

    if (base.length < 105 && serviceNames.length > 0) {
      const withServices = `${base.replace(/[.!?\s]+$/, '')}. Usluge: ${serviceNames.join(', ')}.`
      return truncateAtWord(withServices, 160)
    }

    if (base.length < 120) {
      return truncateAtWord(`${base.replace(/[.!?\s]+$/, '')}. Online zakazivanje termina.`, 160)
    }

    return truncateAtWord(base, 160)
  }

  if (serviceNames.length > 0) {
    return truncateAtWord(
      `${contextLead} — ${serviceNames.join(', ')}. Brzo online zakazivanje termina na Tvoj Izlog.`,
      160,
    )
  }

  return truncateAtWord(
    `${contextLead}. Pregledajte usluge, recenzije i slobodne termine i zakažite online.`,
    160,
  )
}

export function computeSalonOgVersion(salon: SalonSeoInput): string {
  const logoRaw = salon.logo_url || ''
  const logoSig =
    logoRaw.length > 96
      ? `${logoRaw.slice(0, 48)}:${logoRaw.slice(-48)}:${logoRaw.length}`
      : logoRaw

  const seed = [
    cleanText(salon.naziv),
    cleanText(salon.slug),
    inferSalonKategorija(salon),
    cleanText(salon.tip),
    cleanText(salon.opis),
    cleanText(salon.grad),
    cleanText(salon.boja_primarna),
    cleanText(salon.boja_sekundarna),
    cleanText(salon.boja_akcent),
    logoSig,
  ].join('|')

  let hash = 2166136261
  for (let i = 0; i < seed.length; i += 1) {
    hash ^= seed.charCodeAt(i)
    hash = Math.imul(hash, 16777619)
  }
  return (hash >>> 0).toString(36)
}

export function buildSalonOgImageUrl(
  salon: SalonSeoInput,
  fallbackSlug?: string,
  baseUrl: string = CANONICAL_SITE_URL,
): string {
  const slug = cleanText(salon.slug || fallbackSlug).toLowerCase()
  const root = baseUrl.replace(/\/$/, '') || CANONICAL_SITE_URL
  if (!slug) return `${root}/opengraph-image`
  const v = computeSalonOgVersion(salon)
  return `${root}/api/og/salon/${encodeURIComponent(slug)}?v=${encodeURIComponent(v)}`
}

export function buildSalonLogoProxyUrl(
  salon: SalonSeoInput,
  fallbackSlug?: string,
  baseUrl: string = CANONICAL_SITE_URL,
): string {
  const slug = cleanText(salon.slug || fallbackSlug).toLowerCase()
  const root = baseUrl.replace(/\/$/, '') || CANONICAL_SITE_URL
  if (!slug) return `${root}/opengraph-image`
  const v = computeSalonOgVersion(salon)
  return `${root}/api/salon/logo/${encodeURIComponent(slug)}?v=${encodeURIComponent(v)}`
}

export function buildSalonShareMessage(
  salon: SalonSeoInput,
  canonicalUrl: string,
  usluge: SalonSeoServiceItem[] = [],
): string {
  const { occupation } = resolveSalonOccupationLabel(salon)
  const naziv = cleanText(salon.naziv) || 'Salon'
  const grad = cleanText(salon.grad)
  const customOpis = cleanText(salon.opis)
  const serviceNames = usluge.map((u) => cleanText(u.naziv)).filter(Boolean).slice(0, 3)

  const headerLine = `${naziv} — ${occupation}${grad ? ` (${grad})` : ''}`
  const detailLine = customOpis
    ? truncateAtWord(customOpis, 130)
    : serviceNames.length > 0
      ? `Usluge: ${serviceNames.join(', ')}`
      : 'Online zakazivanje termina u nekoliko sekundi.'

  const resolvedUrl =
    canonicalUrl ||
    `${CANONICAL_SITE_URL}${buildSalonCanonicalPath(salon, salon.slug || undefined)}`

  return `${headerLine}\n${detailLine}\nZakažite termin: ${resolvedUrl}`
}
