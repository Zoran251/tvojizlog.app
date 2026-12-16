import { notFound, permanentRedirect } from 'next/navigation'
import Link from 'next/link'
import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { getPublicSupabaseEnv } from '@/lib/env-supabase'
import { getPublicSalonPageBundle, resolvePublicSalonSummary } from '@/lib/public-salon-bundle'
import { CITY_SLUGS, DJELATNOSTI, isReservedSlug, LEGACY_DJELATNOSTI } from '@/lib/slug-validation'
import {
  getCategoryMeta,
  inferSalonKategorija,
  LEGACY_CATEGORY_REDIRECTS,
  type SalonKategorija,
} from '@/lib/salon-categories'
import { buildSalonCanonicalPath, CANONICAL_SITE_URL } from '@/lib/public-site-url'
import {
  buildSalonLogoProxyUrl,
  buildSalonOgImageUrl,
  buildSalonSeoDescription,
  buildSalonSeoTitle,
  resolveSalonOccupationLabel,
} from '@/lib/salon-seo'
import SalonLandingClient from '@/app/salon/[slug]/salon-landing-client'
import { getServerSupabaseClient, hasServiceRoleKey } from '@/lib/server-supabase'
import type { RecenzijaItem, Salon, Usluga } from '@/app/salon/[slug]/types'

export const dynamic = 'force-dynamic'

interface HubSalonRow {
  id: string
  naziv: string
  slug: string
  adresa?: string | null
  grad?: string | null
  opis?: string | null
  logo_url?: string | null
  radno_od?: string | null
  radno_do?: string | null
  tip?: string | null
  kategorija?: string | null
  aktivan?: boolean | null
}

interface CityRow {
  id?: string
  slug: string
  display_name: string
  region?: string | null
}

function createDbReadClient(): {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  client: SupabaseClient<any, any, any> | null
  table: 'saloni' | 'saloni_public'
} {
  if (hasServiceRoleKey()) {
    const srv = getServerSupabaseClient()
    if (srv) return { client: srv, table: 'saloni' }
  }
  const { url, anonKey, ok } = getPublicSupabaseEnv()
  if (!ok) return { client: null, table: 'saloni_public' }
  const anon = createClient(url, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
  return { client: anon, table: 'saloni_public' }
}

async function fetchSalonsForCategory(
  category: SalonKategorija,
  cityDisplayName?: string,
): Promise<HubSalonRow[]> {
  const { client, table } = createDbReadClient()
  if (!client) return []

  const colsWithCat =
    'id, naziv, slug, adresa, grad, opis, logo_url, radno_od, radno_do, tip, kategorija, aktivan'
  const colsNoCat =
    'id, naziv, slug, adresa, grad, opis, logo_url, radno_od, radno_do, tip, aktivan'

  const primary = await client
    .from(table)
    .select(colsWithCat)
    .order('naziv', { ascending: true })
    .limit(500)

  let rows: HubSalonRow[] = []
  if (!primary.error && Array.isArray(primary.data)) {
    rows = primary.data as unknown as HubSalonRow[]
  } else if (primary.error && /kategorija|saloni_public|relation|column|schema cache/i.test(primary.error.message)) {
    const fallbackTable =
      table === 'saloni_public' && /saloni_public|relation/i.test(primary.error.message) ? 'saloni' : table
    const legacy = await client
      .from(fallbackTable)
      .select(colsNoCat)
      .order('naziv', { ascending: true })
      .limit(500)
    if (legacy.error || !Array.isArray(legacy.data)) return []
    rows = legacy.data as unknown as HubSalonRow[]
  } else {
    return []
  }

  const targetCity = cityDisplayName?.trim().toLowerCase()
  return rows.filter((row) => {
    if (!row.slug || row.aktivan === false) return false
    if (inferSalonKategorija(row) !== category) return false
    if (targetCity && row.grad?.trim().toLowerCase() !== targetCity) return false
    return true
  })
}

async function fetchCitiesList(): Promise<CityRow[]> {
  const { client } = createDbReadClient()
  if (!client) return []
  const { data } = await client
    .from('cities')
    .select('id, slug, display_name, region')
    .order('display_name', { ascending: true })
  return (data || []) as CityRow[]
}

async function resolveCityBySlug(gradSlug: string): Promise<{ isCity: boolean; displayName: string }> {
  const clean = gradSlug.trim().toLowerCase()
  const { client } = createDbReadClient()
  if (client) {
    const { data } = await client
      .from('cities')
      .select('slug, display_name')
      .eq('slug', clean)
      .maybeSingle()
    if (data?.display_name) {
      return { isCity: true, displayName: String(data.display_name) }
    }
  }
  if (CITY_SLUGS.has(clean)) {
    const pretty = clean
      .split('-')
      .map((part) => (part ? part[0].toUpperCase() + part.slice(1) : ''))
      .join(' ')
    return { isCity: true, displayName: pretty }
  }
  return { isCity: false, displayName: clean }
}

async function resolveRedirectFromSlugHistory(oldSlug: string): Promise<string | null> {
  const { client } = createDbReadClient()
  if (!client) return null

  const { data: hist } = await client
    .from('slug_history')
    .select('business_id')
    .eq('old_slug', oldSlug)
    .maybeSingle()

  const bizId = hist && typeof hist.business_id === 'string' ? hist.business_id : null
  if (!bizId) return null

  const { data: sal } = await client
    .from('saloni')
    .select('slug, tip, naziv')
    .eq('id', bizId)
    .maybeSingle()

  if (!sal?.slug) return null
  const summary = await resolvePublicSalonSummary(String(sal.slug))
  if (summary) return summary.canonicalPath

  const fallbackCat = inferSalonKategorija({ tip: sal.tip, naziv: sal.naziv })
  return `/${fallbackCat}/${encodeURIComponent(String(sal.slug))}`
}

function buildSalonJsonLd(
  salon: Salon,
  canonicalUrl: string,
  category: SalonKategorija,
  usluge: Usluga[],
  recenzije: RecenzijaItem[],
) {
  const catMeta = getCategoryMeta(category)
  const { occupation } = resolveSalonOccupationLabel(salon)
  const cleanSlug = (salon.slug || '').trim().toLowerCase()
  const logoProxyUrl = buildSalonLogoProxyUrl(salon, cleanSlug, CANONICAL_SITE_URL)
  const ogBannerUrl = buildSalonOgImageUrl(salon, cleanSlug, CANONICAL_SITE_URL)
  const seoDescription = buildSalonSeoDescription(salon, usluge)

  const schema: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': catMeta.schemaType,
    '@id': `${canonicalUrl}#business`,
    name: salon.naziv,
    url: canonicalUrl,
    description: seoDescription,
    logo: {
      '@type': 'ImageObject',
      url: logoProxyUrl,
      width: 400,
      height: 400,
      caption: `${salon.naziv} logo`,
    },
    image: [ogBannerUrl, logoProxyUrl],
    knowsAbout: Array.from(
      new Set([
        occupation,
        catMeta.label,
        ...usluge.slice(0, 6).map((u) => u.naziv).filter(Boolean),
      ]),
    ),
  }
  if (salon.telefon) schema.telephone = salon.telefon
  if (salon.grad) {
    schema.areaServed = {
      '@type': 'City',
      name: salon.grad,
    }
  }
  if (salon.adresa || salon.grad) {
    schema.address = {
      '@type': 'PostalAddress',
      ...(salon.adresa ? { streetAddress: salon.adresa } : {}),
      ...(salon.grad ? { addressLocality: salon.grad } : {}),
    }
  }
  if (recenzije.length > 0) {
    const avg = recenzije.reduce((sum, r) => sum + Number(r.ocjena || 0), 0) / recenzije.length
    schema.aggregateRating = {
      '@type': 'AggregateRating',
      ratingValue: Number(avg.toFixed(1)),
      reviewCount: recenzije.length,
    }
  }
  if (usluge.length > 0) {
    schema.hasOfferCatalog = {
      '@type': 'OfferCatalog',
      name: `Usluge — ${salon.naziv}`,
      itemListElement: usluge.slice(0, 15).map((u) => ({
        '@type': 'Offer',
        itemOffered: {
          '@type': 'Service',
          name: u.naziv,
          ...(u.opis ? { description: u.opis } : {}),
        },
        ...(Number.isFinite(Number(u.cijena))
          ? { price: Number(u.cijena), priceCurrency: u.valuta || 'EUR' }
          : {}),
      })),
    }
  }

  const breadcrumb = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      {
        '@type': 'ListItem',
        position: 1,
        name: 'Početna',
        item: CANONICAL_SITE_URL,
      },
      {
        '@type': 'ListItem',
        position: 2,
        name: catMeta.label,
        item: `${CANONICAL_SITE_URL}/${category}`,
      },
      {
        '@type': 'ListItem',
        position: 3,
        name: salon.naziv,
        item: canonicalUrl,
      },
    ],
  }

  return [schema, breadcrumb]
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string[] }> }) {
  const { slug } = await params
  if (!slug || slug.length === 0) return { title: 'Tvoj Izlog' }

  if (slug.length === 1) {
    const seg0 = slug[0].trim().toLowerCase()
    const cleanCat = LEGACY_CATEGORY_REDIRECTS[seg0] || (DJELATNOSTI.has(seg0) ? (seg0 as SalonKategorija) : null)
    if (cleanCat) {
      const meta = getCategoryMeta(cleanCat)
      return {
        title: `${meta.hubTitle} | Tvoj Izlog`,
        description: meta.description,
        alternates: { canonical: `${CANONICAL_SITE_URL}/${cleanCat}` },
        robots: { index: true, follow: true },
      }
    }
    const bareSalon = await resolvePublicSalonSummary(seg0)
    if (bareSalon) {
      return {
        title: `${bareSalon.naziv} | Tvoj Izlog`,
        alternates: { canonical: `${CANONICAL_SITE_URL}${bareSalon.canonicalPath}` },
      }
    }
  }

  if (slug.length === 2) {
    const rawCat = slug[0].trim().toLowerCase()
    const seg1 = decodeURIComponent(slug[1]).trim().toLowerCase()
    const cleanCat = LEGACY_CATEGORY_REDIRECTS[rawCat] || (DJELATNOSTI.has(rawCat) ? (rawCat as SalonKategorija) : null)

    if (cleanCat) {
      const catMeta = getCategoryMeta(cleanCat)
      const cityRes = await resolveCityBySlug(seg1)
      if (cityRes.isCity) {
        const salons = await fetchSalonsForCategory(cleanCat, cityRes.displayName)
        return {
          title: `${catMeta.hubTitle} u ${cityRes.displayName} | Tvoj Izlog`,
          description: `Najbolji ${catMeta.hubTitle.toLowerCase()} u gradu ${cityRes.displayName}. Zakazivanje termina online za nekoliko sekundi.`,
          alternates: { canonical: `${CANONICAL_SITE_URL}/${cleanCat}/${seg1}` },
          robots: { index: salons.length >= 3, follow: true },
        }
      }

      const bundle = await getPublicSalonPageBundle(seg1)
      if (bundle.salon) {
        const canonPath = buildSalonCanonicalPath(bundle.salon, seg1)
        const canonUrl = `${CANONICAL_SITE_URL}${canonPath}`
        const { occupation } = resolveSalonOccupationLabel(bundle.salon)
        const title = buildSalonSeoTitle(bundle.salon)
        const description = buildSalonSeoDescription(bundle.salon, bundle.usluge)
        const ogImageUrl = buildSalonOgImageUrl(bundle.salon, seg1, CANONICAL_SITE_URL)
        return {
          title,
          description,
          alternates: { canonical: canonUrl },
          openGraph: {
            title,
            description,
            url: canonUrl,
            siteName: 'Tvoj Izlog',
            locale: 'sr_Latn',
            type: 'website',
            images: [
              {
                url: ogImageUrl,
                width: 1200,
                height: 630,
                type: 'image/png',
                alt: `${bundle.salon.naziv} — ${occupation}`,
              },
            ],
          },
          twitter: {
            card: 'summary_large_image',
            title,
            description,
            images: [ogImageUrl],
          },
          robots: { index: true, follow: true },
        }
      }
    }
  }

  return { title: 'Tvoj Izlog' }
}

export default async function CatchAllSlugPage({
  params,
}: {
  params: Promise<{ slug: string[] }>
}) {
  const { slug } = await params
  if (!slug || slug.length === 0) notFound()

  // 1) Jedan segment: /[kategorija] ili stari /[slug] -> 301 ka /[kategorija]/[slug]
  if (slug.length === 1) {
    const cleanSlug = decodeURIComponent(slug[0]).trim().toLowerCase()

    if (LEGACY_DJELATNOSTI.has(cleanSlug) && !DJELATNOSTI.has(cleanSlug)) {
      permanentRedirect(`/${LEGACY_CATEGORY_REDIRECTS[cleanSlug]}`)
    }

    if (DJELATNOSTI.has(cleanSlug)) {
      const category = cleanSlug as SalonKategorija
      const catMeta = getCategoryMeta(category)
      const [salons, citiesList] = await Promise.all([
        fetchSalonsForCategory(category),
        fetchCitiesList(),
      ])

      const breadcrumbLd = {
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Početna', item: CANONICAL_SITE_URL },
          { '@type': 'ListItem', position: 2, name: catMeta.label, item: `${CANONICAL_SITE_URL}/${category}` },
        ],
      }

      return (
        <main className="min-h-screen bg-[#0a0a0a] text-[#f5f0e8] px-4 py-12 md:py-20">
          <script
            type="application/ld+json"
            dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbLd) }}
          />
          <div className="max-w-6xl mx-auto">
            <header className="mb-12 border-b border-[#262626] pb-8">
              <div className="flex items-center gap-2 text-xs uppercase tracking-widest text-[#d4af37] mb-2 font-mono">
                <Link href="/" className="hover:underline">Početna</Link>
                <span>/</span>
                <span>{catMeta.label}</span>
              </div>
              <h1 className="text-3xl md:text-5xl font-bold tracking-tight mb-4 text-[#f5f0e8]">
                {catMeta.hubTitle}
              </h1>
              <p className="text-base text-[#a39e93] max-w-2xl">
                {catMeta.description}
              </p>
            </header>

            {citiesList.length > 0 && (
              <section className="mb-10">
                <h2 className="text-sm font-mono uppercase tracking-wider text-[#d4af37] mb-4">
                  Filtrirajte po gradovima
                </h2>
                <div className="flex flex-wrap gap-2">
                  <Link
                    href={`/${category}`}
                    className="px-3 py-1.5 rounded-full text-xs font-medium bg-[#d4af37] text-black"
                  >
                    Svi gradovi ({salons.length})
                  </Link>
                  {citiesList.map((city) => {
                    const countInCity = salons.filter(
                      (s) => s.grad?.trim().toLowerCase() === city.display_name.toLowerCase(),
                    ).length
                    if (countInCity === 0) return null
                    return (
                      <Link
                        key={city.id || city.slug}
                        href={`/${category}/${city.slug}`}
                        className="px-3 py-1.5 rounded-full text-xs font-medium bg-[#1a1a1a] border border-[#2a2a2a] text-[#f5f0e8] hover:border-[#d4af37] transition-colors"
                      >
                        {city.display_name} ({countInCity})
                      </Link>
                    )
                  })}
                </div>
              </section>
            )}

            <section>
              {salons.length === 0 ? (
                <div className="bg-[#121212] border border-[#262626] rounded-2xl p-8 text-center text-[#a39e93]">
                  Trenutno nema aktivnih izloga u kategoriji {catMeta.label}. Budite među prvima!
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {salons.map((salon) => {
                    const href = buildSalonCanonicalPath({ ...salon, kategorija: category })
                    return (
                      <article
                        key={salon.id}
                        className="bg-[#121212] border border-[#262626] rounded-2xl p-6 flex flex-col justify-between hover:border-[#d4af37]/50 transition-colors"
                      >
                        <div>
                          {salon.logo_url && (
                            <div className="w-12 h-12 rounded-xl overflow-hidden mb-4 bg-[#1a1a1a] border border-[#2a2a2a]">
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img src={salon.logo_url} alt={salon.naziv} className="w-full h-full object-cover" />
                            </div>
                          )}
                          <h3 className="text-xl font-bold text-[#f5f0e8] mb-2">{salon.naziv}</h3>
                          <p className="text-sm text-[#a39e93] mb-4 line-clamp-2">
                            {salon.opis || 'Online zakazivanje termina i upravljanje poslovanjem.'}
                          </p>
                          <div className="text-xs text-[#a39e93] space-y-1 mb-6 font-mono">
                            {salon.adresa && <div>{salon.adresa}{salon.grad ? `, ${salon.grad}` : ''}</div>}
                            {salon.radno_od && salon.radno_do && (
                              <div>Radno vrijeme: {salon.radno_od} — {salon.radno_do}</div>
                            )}
                          </div>
                        </div>
                        <Link
                          href={href}
                          className="w-full text-center py-2.5 px-4 rounded-xl bg-[#d4af37] text-black font-semibold text-sm hover:bg-[#e5c158] transition-colors"
                        >
                          Posjeti izlog i zakaži
                        </Link>
                      </article>
                    )
                  })}
                </div>
              )}
            </section>
          </div>
        </main>
      )
    }

    if (isReservedSlug(cleanSlug)) {
      notFound()
    }

    // Stari URL /<slug> -> trajno 301 preusmjerenje ka /<kategorija>/<slug>
    const bundle = await getPublicSalonPageBundle(cleanSlug)
    if (bundle.salon) {
      permanentRedirect(buildSalonCanonicalPath(bundle.salon, cleanSlug))
    }

    const histRedirect = await resolveRedirectFromSlugHistory(cleanSlug)
    if (histRedirect) {
      permanentRedirect(histRedirect)
    }

    notFound()
  }

  // 2) Dva segmenta: /[kategorija]/[grad] (gradski hub) ILI /[kategorija]/[slug] (kanonska stranica salona)
  if (slug.length === 2) {
    const rawCat = slug[0].trim().toLowerCase()
    const seg1 = decodeURIComponent(slug[1]).trim().toLowerCase()

    // Preusmjeri naslijeđene prefikse kategorija u jednini (/frizer/...) ka množini (/frizeri/...)
    if (LEGACY_DJELATNOSTI.has(rawCat) && !DJELATNOSTI.has(rawCat)) {
      const targetCat = LEGACY_CATEGORY_REDIRECTS[rawCat]
      permanentRedirect(`/${targetCat}/${encodeURIComponent(seg1)}`)
    }

    if (!DJELATNOSTI.has(rawCat)) {
      notFound()
    }

    const category = rawCat as SalonKategorija
    const catMeta = getCategoryMeta(category)

    // Provjeri da li je drugi segment gradski hub
    const cityRes = await resolveCityBySlug(seg1)
    if (cityRes.isCity) {
      const [salons, citiesList] = await Promise.all([
        fetchSalonsForCategory(category, cityRes.displayName),
        fetchCitiesList(),
      ])

      const breadcrumbLd = {
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Početna', item: CANONICAL_SITE_URL },
          { '@type': 'ListItem', position: 2, name: catMeta.label, item: `${CANONICAL_SITE_URL}/${category}` },
          {
            '@type': 'ListItem',
            position: 3,
            name: cityRes.displayName,
            item: `${CANONICAL_SITE_URL}/${category}/${seg1}`,
          },
        ],
      }

      return (
        <main className="min-h-screen bg-[#0a0a0a] text-[#f5f0e8] px-4 py-12 md:py-20">
          <script
            type="application/ld+json"
            dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbLd) }}
          />
          <div className="max-w-6xl mx-auto">
            <header className="mb-12 border-b border-[#262626] pb-8">
              <div className="flex items-center gap-2 text-xs uppercase tracking-widest text-[#d4af37] mb-2 font-mono">
                <Link href={`/${category}`} className="hover:underline">{catMeta.label}</Link>
                <span>/</span>
                <span>{cityRes.displayName}</span>
              </div>
              <h1 className="text-3xl md:text-5xl font-bold tracking-tight mb-4 text-[#f5f0e8]">
                {catMeta.hubTitle} u gradu {cityRes.displayName}
              </h1>
              <p className="text-base text-[#a39e93] max-w-2xl">
                Pregledajte partnere u gradu {cityRes.displayName} i zakažite termin online.
              </p>
            </header>

            {citiesList.length > 0 && (
              <section className="mb-10">
                <h2 className="text-sm font-mono uppercase tracking-wider text-[#d4af37] mb-4">
                  Ostali gradovi
                </h2>
                <div className="flex flex-wrap gap-2">
                  <Link
                    href={`/${category}`}
                    className="px-3 py-1.5 rounded-full text-xs font-medium bg-[#1a1a1a] border border-[#2a2a2a] text-[#f5f0e8] hover:border-[#d4af37] transition-colors"
                  >
                    Svi gradovi
                  </Link>
                  {citiesList.map((c) => (
                    <Link
                      key={c.id || c.slug}
                      href={`/${category}/${c.slug}`}
                      className={`px-3 py-1.5 rounded-full text-xs font-medium transition-colors ${
                        c.slug === seg1
                          ? 'bg-[#d4af37] text-black font-semibold'
                          : 'bg-[#1a1a1a] border border-[#2a2a2a] text-[#f5f0e8] hover:border-[#d4af37]'
                      }`}
                    >
                      {c.display_name}
                    </Link>
                  ))}
                </div>
              </section>
            )}

            <section>
              {salons.length === 0 ? (
                <div className="bg-[#121212] border border-[#262626] rounded-2xl p-8 text-center text-[#a39e93]">
                  Trenutno nema aktivnih izloga u kategoriji {catMeta.label} za grad {cityRes.displayName}.
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {salons.map((salon) => {
                    const href = buildSalonCanonicalPath({ ...salon, kategorija: category })
                    return (
                      <article
                        key={salon.id}
                        className="bg-[#121212] border border-[#262626] rounded-2xl p-6 flex flex-col justify-between hover:border-[#d4af37]/50 transition-colors"
                      >
                        <div>
                          {salon.logo_url && (
                            <div className="w-12 h-12 rounded-xl overflow-hidden mb-4 bg-[#1a1a1a] border border-[#2a2a2a]">
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img src={salon.logo_url} alt={salon.naziv} className="w-full h-full object-cover" />
                            </div>
                          )}
                          <h3 className="text-xl font-bold text-[#f5f0e8] mb-2">{salon.naziv}</h3>
                          <p className="text-sm text-[#a39e93] mb-4 line-clamp-2">
                            {salon.opis || 'Online zakazivanje termina i upravljanje poslovanjem.'}
                          </p>
                          <div className="text-xs text-[#a39e93] space-y-1 mb-6 font-mono">
                            {salon.adresa && <div>{salon.adresa}{salon.grad ? `, ${salon.grad}` : ''}</div>}
                            {salon.radno_od && salon.radno_do && (
                              <div>Radno vrijeme: {salon.radno_od} — {salon.radno_do}</div>
                            )}
                          </div>
                        </div>
                        <Link
                          href={href}
                          className="w-full text-center py-2.5 px-4 rounded-xl bg-[#d4af37] text-black font-semibold text-sm hover:bg-[#e5c158] transition-colors"
                        >
                          Posjeti izlog i zakaži
                        </Link>
                      </article>
                    )
                  })}
                </div>
              )}
            </section>
          </div>
        </main>
      )
    }

    // Javni izlog salona: /[kategorija]/[slug]
    const bundle = await getPublicSalonPageBundle(seg1)
    if (bundle.salon) {
      const canonKat = inferSalonKategorija(bundle.salon)
      const canonSlug = (bundle.salon.slug || seg1).trim().toLowerCase()
      if (canonKat !== category || canonSlug !== seg1) {
        permanentRedirect(`/${canonKat}/${encodeURIComponent(canonSlug)}`)
      }

      const canonicalUrl = `${CANONICAL_SITE_URL}/${canonKat}/${encodeURIComponent(canonSlug)}`
      const jsonLdPayloads = buildSalonJsonLd(
        bundle.salon,
        canonicalUrl,
        canonKat,
        bundle.usluge,
        bundle.recenzije,
      )

      return (
        <>
          {jsonLdPayloads.map((ld, idx) => (
            <script
              key={idx}
              type="application/ld+json"
              dangerouslySetInnerHTML={{ __html: JSON.stringify(ld) }}
            />
          ))}
          <SalonLandingClient
            initialSlug={bundle.salon.slug || canonSlug}
            initialSalon={bundle.salon}
            initialUsluge={bundle.usluge}
            initialZaposleni={bundle.zaposleni}
            initialLojalnost={bundle.lojalnost}
            initialSlike={bundle.slike}
            initialRecenzije={bundle.recenzije}
          />
        </>
      )
    }

    // Istorija promjene sluga -> 301 ka novom kanonskom URL-u
    const histRedirect = await resolveRedirectFromSlugHistory(seg1)
    if (histRedirect) {
      permanentRedirect(histRedirect)
    }

    notFound()
  }

  notFound()
}
