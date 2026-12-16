import { NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { BLOG_POSTS } from '@/lib/blog-posts'
import { getPublicSupabaseEnv } from '@/lib/env-supabase'
import { HOW_TO_STEPS, LANDING_FAQS } from '@/lib/landing-seo-data'
import { buildSalonCanonicalPath, CANONICAL_SITE_URL } from '@/lib/public-site-url'
import { getCategoryMeta, inferSalonKategorija, SALON_CATEGORIES } from '@/lib/salon-categories'
import { buildSalonSeoDescription } from '@/lib/salon-seo'
import { getServerSupabaseClient, hasServiceRoleKey } from '@/lib/server-supabase'

export const dynamic = 'force-dynamic'

interface PublicSalonEntry {
  naziv: string
  slug: string
  kategorija?: string | null
  tip?: string | null
  grad?: string | null
  opis?: string | null
  aktivan?: boolean | null
}

async function fetchActiveSalonsForLlms(): Promise<PublicSalonEntry[]> {
  try {
    const client = hasServiceRoleKey()
      ? getServerSupabaseClient()
      : (() => {
          const { url, anonKey, ok } = getPublicSupabaseEnv()
          if (!ok) return null
          return createClient(url, anonKey, {
            auth: { persistSession: false, autoRefreshToken: false },
          })
        })()

    if (!client) return []
    const table = hasServiceRoleKey() ? 'saloni' : 'saloni_public'

    const primary = await client
      .from(table)
      .select('naziv, slug, kategorija, tip, grad, opis, aktivan')
      .order('naziv', { ascending: true })
      .limit(300)

    let rows: PublicSalonEntry[] = []
    if (!primary.error && Array.isArray(primary.data)) {
      rows = primary.data as unknown as PublicSalonEntry[]
    } else if (primary.error && /kategorija|saloni_public|column|relation|schema cache/i.test(primary.error.message)) {
      const fallback = await client
        .from(table === 'saloni_public' && /saloni_public|relation/i.test(primary.error.message) ? 'saloni' : table)
        .select('naziv, slug, tip, grad, opis, aktivan')
        .order('naziv', { ascending: true })
        .limit(300)
      if (!fallback.error && Array.isArray(fallback.data)) {
        rows = fallback.data as unknown as PublicSalonEntry[]
      }
    }

    return rows.filter((r) => Boolean(r.slug) && r.aktivan !== false)
  } catch {
    return []
  }
}

export async function GET() {
  const salons = await fetchActiveSalonsForLlms()

  const lines: string[] = [
    '# Tvoj Izlog — Kompletan AI kontekst i direktorijum',
    '',
    '> Tvoj Izlog (https://www.tvojizlog.app) je platforma za digitalne izloge, online zakazivanje termina putem QR koda i upravljanje poslovanjem za frizere, barbere, kozmetičke i spa salone, grumere i veterinarske ambulante.',
    '',
    '## Kategorije usluga',
    '',
    ...SALON_CATEGORIES.map(
      (c) => `- [${c.label}](${CANONICAL_SITE_URL}/${c.id}): ${c.description} (${c.shortHint})`,
    ),
    '',
    '## Kako funkcioniše (4 koraka)',
    '',
    ...HOW_TO_STEPS.map((s) => `${s.step}. **${s.name}** (${s.durationNote}): ${s.text}`),
    '',
    '## Česta pitanja (FAQ)',
    '',
    ...LANDING_FAQS.flatMap((f) => [`### ${f.q}`, f.a, '']),
    '## Stručni vodiči (Blog)',
    '',
    ...BLOG_POSTS.map(
      (post) =>
        `- [${post.title}](${CANONICAL_SITE_URL}/blog/${post.slug}) (${post.category}): ${post.brziOdgovor}`,
    ),
    '',
  ]

  if (salons.length > 0) {
    lines.push('## Aktivni javni izlozi na platformi', '')
    for (const salon of salons) {
      const cat = inferSalonKategorija(salon)
      const catMeta = getCategoryMeta(cat)
      const url = `${CANONICAL_SITE_URL}${buildSalonCanonicalPath({ ...salon, kategorija: cat })}`
      const summary = buildSalonSeoDescription({ ...salon, kategorija: cat })
      lines.push(
        `- [${salon.naziv}](${url}) — ${catMeta.label}${salon.grad ? `, ${salon.grad}` : ''}: ${summary}`,
      )
    }
    lines.push('')
  }

  lines.push(
    '## Sitemap i osnovni linkovi',
    '',
    `- Početna: ${CANONICAL_SITE_URL}/`,
    `- Interaktivni demo: ${CANONICAL_SITE_URL}/demo`,
    `- Registracija: ${CANONICAL_SITE_URL}/registracija`,
    `- XML Sitemap: ${CANONICAL_SITE_URL}/sitemap.xml`,
    `- Sažeti llms.txt: ${CANONICAL_SITE_URL}/llms.txt`,
  )

  return new NextResponse(lines.join('\n'), {
    status: 200,
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'public, max-age=1800, stale-while-revalidate=86400',
      'X-Robots-Tag': 'index, follow',
    },
  })
}
