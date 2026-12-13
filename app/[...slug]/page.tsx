import { notFound, permanentRedirect } from 'next/navigation'
import Link from 'next/link'
import { getPublicSalonPageBundle } from '@/lib/public-salon-bundle'
import { isReservedSlug, DJELATNOSTI } from '@/lib/slug-validation'
import SalonLandingClient from '@/app/salon/[slug]/salon-landing-client'
import { getServerSupabaseClient, hasServiceRoleKey } from '@/lib/server-supabase'
import { CANONICAL_SITE_URL } from '@/lib/public-site-url'

export const dynamic = 'force-dynamic'

const DJELATNOST_NAMES: Record<string, string> = {
  frizer: 'Frizeri i barberi',
  kozmetika: 'Kozmetički i spa saloni',
  grumer: 'Grumeri za kućne ljubimce',
  veterinar: 'Veterinarske stanice i ambulante',
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string[] }> }) {
  const { slug } = await params
  if (!slug || slug.length === 0) return { title: 'Tvoj Izlog' }

  if (slug.length === 1) {
    const cleanDjelatnost = slug[0].trim().toLowerCase()
    if (DJELATNOSTI.has(cleanDjelatnost)) {
      const nazivDjelatnosti = DJELATNOST_NAMES[cleanDjelatnost] || cleanDjelatnost
      let count = 0
      if (hasServiceRoleKey()) {
        const srv = getServerSupabaseClient()
        if (srv) {
          const { count: c } = await srv
            .from('saloni')
            .select('*', { count: 'exact', head: true })
            .eq('aktivan', true)
            .eq('tip', cleanDjelatnost)
          count = c || 0
        }
      }
      return {
        title: `${nazivDjelatnosti} | Tvoj Izlog`,
        description: `Pronađite najbolje salone i usluge u kategoriji ${nazivDjelatnosti}. Zakazivanje termina online za nekoliko sekundi.`,
        alternates: { canonical: `${CANONICAL_SITE_URL}/${cleanDjelatnost}` },
        robots: { index: count >= 3, follow: true },
      }
    }
  }

  if (slug.length === 2) {
    const cleanDjelatnost = slug[0].trim().toLowerCase()
    const cleanGradSlug = slug[1].trim().toLowerCase()
    if (DJELATNOSTI.has(cleanDjelatnost)) {
      const nazivDjelatnosti = DJELATNOST_NAMES[cleanDjelatnost] || cleanDjelatnost
      let cityName = cleanGradSlug
      let count = 0
      if (hasServiceRoleKey()) {
        const srv = getServerSupabaseClient()
        if (srv) {
          const { data: cityData } = await srv
            .from('cities')
            .select('display_name')
            .eq('slug', cleanGradSlug)
            .maybeSingle()
          if (cityData?.display_name) cityName = cityData.display_name

          const { count: c } = await srv
            .from('saloni')
            .select('*', { count: 'exact', head: true })
            .eq('aktivan', true)
            .eq('tip', cleanDjelatnost)
            .ilike('grad', cityName)
          count = c || 0
        }
      }
      return {
        title: `${nazivDjelatnosti} u ${cityName} | Tvoj Izlog`,
        description: `Najbolji ${nazivDjelatnosti.toLowerCase()} u gradu ${cityName}. Zakazivanje termina online za nekoliko sekundi.`,
        alternates: { canonical: `${CANONICAL_SITE_URL}/${cleanDjelatnost}/${cleanGradSlug}` },
        robots: { index: count >= 3, follow: true },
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

  // 1) Category hub: /[djelatnost]
  if (slug.length === 1) {
    const cleanSlug = slug[0].trim().toLowerCase()
    if (isReservedSlug(cleanSlug) && !DJELATNOSTI.has(cleanSlug)) {
      notFound()
    }

    if (DJELATNOSTI.has(cleanSlug)) {
      const nazivDjelatnosti = DJELATNOST_NAMES[cleanSlug] || cleanSlug
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      let salons: any[] = []
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      let citiesList: any[] = []

      if (hasServiceRoleKey()) {
        const srv = getServerSupabaseClient()
        if (srv) {
          const { data } = await srv
            .from('saloni')
            .select('id, naziv, slug, adresa, grad, opis, logo_url, radno_od, radno_do, tip')
            .eq('aktivan', true)
            .eq('tip', cleanSlug)
            .order('naziv', { ascending: true })
          salons = data || []

          const { data: citiesData } = await srv
            .from('cities')
            .select('id, slug, display_name, region')
            .order('display_name', { ascending: true })
          citiesList = citiesData || []
        }
      }

      return (
        <main className="min-h-screen bg-[#0a0a0a] text-[#f5f0e8] px-4 py-12 md:py-20">
          <div className="max-w-6xl mx-auto">
            <header className="mb-12 border-b border-[#262626] pb-8">
              <div className="text-xs uppercase tracking-widest text-[#d4af37] mb-2 font-mono">
                Kategorija izloga
              </div>
              <h1 className="text-3xl md:text-5xl font-bold tracking-tight mb-4 text-[#f5f0e8]">
                {nazivDjelatnosti}
              </h1>
              <p className="text-base text-[#a39e93] max-w-2xl">
                Pregledajte aktivne partnere i zakažite termin online. Tvoj biznis zaslužuje izlog.
              </p>
            </header>

            {citiesList.length > 0 && (
              <section className="mb-10">
                <h2 className="text-sm font-mono uppercase tracking-wider text-[#d4af37] mb-4">
                  Filtrirajte po gradovima
                </h2>
                <div className="flex flex-wrap gap-2">
                  <Link
                    href={`/${cleanSlug}`}
                    className="px-3 py-1.5 rounded-full text-xs font-medium bg-[#d4af37] text-black"
                  >
                    Svi gradovi ({salons.length})
                  </Link>
                  {citiesList.map((city) => {
                    const countInCity = salons.filter((s) => s.grad?.trim().toLowerCase() === city.display_name.toLowerCase()).length
                    if (countInCity === 0) return null
                    return (
                      <Link
                        key={city.id}
                        href={`/${cleanSlug}/${city.slug}`}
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
                  Trenutno nema aktivnih izloga u ovoj kategoriji. Budite među prvima!
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {salons.map((salon) => (
                    <article
                      key={salon.id}
                      className="bg-[#121212] border border-[#262626] rounded-2xl p-6 flex flex-col justify-between hover:border-[#d4af37]/50 transition-colors"
                    >
                      <div>
                        {salon.logo_url && (
                          <div className="w-12 h-12 rounded-xl overflow-hidden mb-4 bg-[#1a1a1a] border border-[#2a2a2a]">
                            <img src={salon.logo_url} alt={salon.naziv} className="w-full h-full object-cover" />
                          </div>
                        )}
                        <h3 className="text-xl font-bold text-[#f5f0e8] mb-2">{salon.naziv}</h3>
                        <p className="text-sm text-[#a39e93] mb-4 line-clamp-2">
                          {salon.opis || 'Online zakazivanje termina i upravljanje poslovanjem.'}
                        </p>
                        <div className="text-xs text-[#a39e93] space-y-1 mb-6 font-mono">
                          {salon.adresa && <div>📍 {salon.adresa}, {salon.grad}</div>}
                          {salon.radno_od && salon.radno_do && <div>⏰ Radno vrijeme: {salon.radno_od} — {salon.radno_do}</div>}
                        </div>
                      </div>
                      <Link
                        href={`/${encodeURIComponent(salon.slug)}`}
                        className="w-full text-center py-2.5 px-4 rounded-xl bg-[#d4af37] text-black font-semibold text-sm hover:bg-[#e5c158] transition-colors"
                      >
                        Posjeti izlog i zakaži
                      </Link>
                    </article>
                  ))}
                </div>
              )}
            </section>
          </div>
        </main>
      )
    }

    // Salon slug: /[slug]
    const bundle = await getPublicSalonPageBundle(cleanSlug)
    if (bundle.salon) {
      return (
        <SalonLandingClient
          initialSlug={bundle.salon.slug || cleanSlug}
          initialSalon={bundle.salon}
          initialUsluge={bundle.usluge}
          initialZaposleni={bundle.zaposleni}
          initialLojalnost={bundle.lojalnost}
          initialSlike={bundle.slike}
          initialRecenzije={bundle.recenzije}
        />
      )
    }

    // Check slug_history
    if (hasServiceRoleKey()) {
      const srv = getServerSupabaseClient()
      if (srv) {
        const { data: hist } = await srv
          .from('slug_history')
          .select('business_id, saloni ( slug )')
          .eq('old_slug', cleanSlug)
          .maybeSingle()

        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const salonRel = (hist as any)?.saloni
        const currentSlug = Array.isArray(salonRel) ? salonRel[0]?.slug : salonRel?.slug
        if (currentSlug) {
          permanentRedirect(`/${encodeURIComponent(currentSlug)}`)
        }
      }
    }

    notFound()
  }

  // 2) Category + City hub: /[djelatnost]/[grad]
  if (slug.length === 2) {
    const cleanDjelatnost = slug[0].trim().toLowerCase()
    const cleanGradSlug = slug[1].trim().toLowerCase()

    if (!DJELATNOSTI.has(cleanDjelatnost)) {
      notFound()
    }

    const nazivDjelatnosti = DJELATNOST_NAMES[cleanDjelatnost] || cleanDjelatnost
    let cityName = cleanGradSlug
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let salons: any[] = []
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let citiesList: any[] = []

    if (hasServiceRoleKey()) {
      const srv = getServerSupabaseClient()
      if (srv) {
        const { data: cityData } = await srv
          .from('cities')
          .select('id, display_name, slug')
          .eq('slug', cleanGradSlug)
          .maybeSingle()

        if (cityData?.display_name) {
          cityName = cityData.display_name
        }

        const { data } = await srv
          .from('saloni')
          .select('id, naziv, slug, adresa, grad, opis, logo_url, radno_od, radno_do, tip')
          .eq('aktivan', true)
          .eq('tip', cleanDjelatnost)
          .ilike('grad', cityName)
          .order('naziv', { ascending: true })

        salons = data || []

        const { data: citiesData } = await srv
          .from('cities')
          .select('id, slug, display_name, region')
          .order('display_name', { ascending: true })

        citiesList = citiesData || []
      }
    }

    return (
      <main className="min-h-screen bg-[#0a0a0a] text-[#f5f0e8] px-4 py-12 md:py-20">
        <div className="max-w-6xl mx-auto">
          <header className="mb-12 border-b border-[#262626] pb-8">
            <div className="flex items-center gap-2 text-xs uppercase tracking-widest text-[#d4af37] mb-2 font-mono">
              <Link href={`/${cleanDjelatnost}`} className="hover:underline">{nazivDjelatnosti}</Link>
              <span>/</span>
              <span>{cityName}</span>
            </div>
            <h1 className="text-3xl md:text-5xl font-bold tracking-tight mb-4 text-[#f5f0e8]">
              {nazivDjelatnosti} u gradu {cityName}
            </h1>
            <p className="text-base text-[#a39e93] max-w-2xl">
              Pregledajte partnere u opštini {cityName} i zakažite termin online.
            </p>
          </header>

          {citiesList.length > 0 && (
            <section className="mb-10">
              <h2 className="text-sm font-mono uppercase tracking-wider text-[#d4af37] mb-4">
                Ostali gradovi
              </h2>
              <div className="flex flex-wrap gap-2">
                <Link
                  href={`/${cleanDjelatnost}`}
                  className="px-3 py-1.5 rounded-full text-xs font-medium bg-[#1a1a1a] border border-[#2a2a2a] text-[#f5f0e8] hover:border-[#d4af37] transition-colors"
                >
                  Svi gradovi
                </Link>
                {citiesList.map((c) => (
                  <Link
                    key={c.id}
                    href={`/${cleanDjelatnost}/${c.slug}`}
                    className={`px-3 py-1.5 rounded-full text-xs font-medium transition-colors ${
                      c.slug === cleanGradSlug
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
                Trenutno nema aktivnih izloga u kategoriji {nazivDjelatnosti} za grad {cityName}.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {salons.map((salon) => (
                  <article
                    key={salon.id}
                    className="bg-[#121212] border border-[#262626] rounded-2xl p-6 flex flex-col justify-between hover:border-[#d4af37]/50 transition-colors"
                  >
                    <div>
                      {salon.logo_url && (
                        <div className="w-12 h-12 rounded-xl overflow-hidden mb-4 bg-[#1a1a1a] border border-[#2a2a2a]">
                          <img src={salon.logo_url} alt={salon.naziv} className="w-full h-full object-cover" />
                        </div>
                      )}
                      <h3 className="text-xl font-bold text-[#f5f0e8] mb-2">{salon.naziv}</h3>
                      <p className="text-sm text-[#a39e93] mb-4 line-clamp-2">
                        {salon.opis || 'Online zakazivanje termina i upravljanje poslovanjem.'}
                      </p>
                      <div className="text-xs text-[#a39e93] space-y-1 mb-6 font-mono">
                        {salon.adresa && <div>📍 {salon.adresa}, {salon.grad}</div>}
                        {salon.radno_od && salon.radno_do && <div>⏰ Radno vrijeme: {salon.radno_od} — {salon.radno_do}</div>}
                      </div>
                    </div>
                    <Link
                      href={`/${encodeURIComponent(salon.slug)}`}
                      className="w-full text-center py-2.5 px-4 rounded-xl bg-[#d4af37] text-black font-semibold text-sm hover:bg-[#e5c158] transition-colors"
                    >
                      Posjeti izlog i zakaži
                    </Link>
                  </article>
                ))}
              </div>
            )}
          </section>
        </div>
      </main>
    )
  }

  notFound()
}
