import { buildSalonSlug } from './slug'

export const RESERVED_SLUGS = new Set([
  'demo',
  'login',
  'logout',
  'dashboard',
  'api',
  'kupac',
  'admin',
  'auth',
  'terms',
  'privacy',
  'zaboravljena-lozinka',
  'blog',
  'cijene',
  'registracija',
  'kontakt',
  'salon',
  'frizer',
  'veterinar',
  'grumer',
  'kozmetika',
  'sitemap.xml',
  'sitemap',
  'robots.txt',
  'robots',
  'favicon.ico',
  'manifest.json',
  '_next',
  'static',
  'assets',
  'images',
  'public',
  'o-nama',
  'pomoc',
  'faq',
  'uslovi',
  'privatnost',
  'app',
  'www',
  'mail',
  'status',
])

export const DJELATNOSTI = new Set(['frizer', 'veterinar', 'grumer', 'kozmetika'])

export function isReservedSlug(slug: string): boolean {
  const normalized = slug.trim().toLowerCase()
  return RESERVED_SLUGS.has(normalized) || DJELATNOSTI.has(normalized)
}

export function validateAndCleanSlug(raw: string): { ok: boolean; slug: string; error?: string } {
  const cleaned = buildSalonSlug(raw)
  if (cleaned.length < 3 || cleaned.length > 40) {
    return { ok: false, slug: cleaned, error: 'Slug mora imati između 3 i 40 znakova.' }
  }
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(cleaned)) {
    return { ok: false, slug: cleaned, error: 'Slug može sadržavati samo mala slova a-z, brojeve 0-9 i crtice.' }
  }
  if (isReservedSlug(cleaned)) {
    return { ok: false, slug: cleaned, error: 'Ova riječ je rezervisana i ne može se koristiti kao naziv izloga.' }
  }
  return { ok: true, slug: cleaned }
}
