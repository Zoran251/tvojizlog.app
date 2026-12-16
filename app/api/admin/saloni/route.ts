import { NextResponse } from 'next/server'
import { z } from 'zod'
import { verifyPlatformAdmin } from '@/lib/admin-api-auth'
import { getServerSupabaseClient, hasServiceRoleKey } from '@/lib/server-supabase'
import { rateLimitByIpDistributed } from '@/lib/rate-limit'
import { hexColorSchema, isSafeImageUrl, UUID_REGEX } from '@/lib/validation'
import { inferSalonKategorija, normalizeSalonKategorija } from '@/lib/salon-categories'
import { buildSalonPublicUrl, CANONICAL_SITE_URL } from '@/lib/public-site-url'

const SALON_SELECT =
  'id, naziv, slug, email, telefon, grad, tip, kategorija, aktivan, opis, adresa, radno_od, radno_do, logo_url, boja_primarna, boja_sekundarna, boja_akcent, boja_font, landing_page, created_at'

const SALON_SELECT_LEGACY =
  'id, naziv, slug, email, telefon, grad, tip, aktivan, opis, adresa, radno_od, radno_do, logo_url, boja_primarna, boja_sekundarna, boja_akcent, boja_font, landing_page, created_at'

const adminSalonPatchSchema = z.object({
  id: z.string().trim().regex(UUID_REGEX, 'Neispravan ID salona.'),
  naziv: z.string().trim().min(1).max(120).optional(),
  slug: z.string().trim().min(1).max(100).regex(/^[a-z0-9-]+$/i, 'Neispravan slug format.').nullable().optional(),
  email: z.string().trim().email('Neispravan email.').max(200).optional(),
  telefon: z.string().trim().max(40).nullable().optional(),
  grad: z.string().trim().max(80).nullable().optional(),
  tip: z.string().trim().max(250).nullable().optional(),
  kategorija: z.string().trim().max(40).nullable().optional(),
  aktivan: z.boolean().optional(),
  opis: z.string().trim().max(2000).nullable().optional(),
  adresa: z.string().trim().max(250).nullable().optional(),
  radno_od: z.string().trim().max(10).nullable().optional(),
  radno_do: z.string().trim().max(10).nullable().optional(),
  logo_url: z
    .string()
    .trim()
    .nullable()
    .optional()
    .refine((v) => isSafeImageUrl(v), 'Logo URL nije podržan ili nije bezbjedan.'),
  boja_primarna: hexColorSchema.nullable().optional(),
  boja_sekundarna: hexColorSchema.nullable().optional(),
  boja_akcent: hexColorSchema.nullable().optional(),
  boja_font: hexColorSchema.nullable().optional(),
  landing_page: z.string().trim().max(200).nullable().optional(),
})

function adminErrorResponse(auth: { error: string; status: number; code?: string; mfa_enrolled?: boolean }) {
  return NextResponse.json(
    {
      error: auth.error,
      ...(auth.code ? { code: auth.code } : {}),
      ...(typeof auth.mfa_enrolled === 'boolean' ? { mfa_enrolled: auth.mfa_enrolled } : {}),
    },
    { status: auth.status },
  )
}

/** Lista svih salona — samo platform admin. */
export async function GET(request: Request) {
  const rl = await rateLimitByIpDistributed(request, 'admin-saloni-read', { maxRequests: 60, windowMs: 60_000 })
  if (!rl.ok) return NextResponse.json({ error: 'Previše zahtjeva.' }, { status: 429 })

  const auth = await verifyPlatformAdmin(request)
  if (!auth.ok) return adminErrorResponse(auth)

  if (!hasServiceRoleKey()) {
    return NextResponse.json({ error: 'Server nije konfigurisan.' }, { status: 503 })
  }

  const admin = getServerSupabaseClient()
  if (!admin) {
    return NextResponse.json({ error: 'Servis nije dostupan.' }, { status: 500 })
  }

  let { data, error } = await admin
    .from('saloni')
    .select(SALON_SELECT)
    .order('created_at', { ascending: false })
    .limit(500)

  if (error && /kategorija|column|schema cache/i.test(error.message)) {
    const legacy = await admin
      .from('saloni')
      .select(SALON_SELECT_LEGACY)
      .order('created_at', { ascending: false })
      .limit(500)
    data = (legacy.data || []).map((row) => ({
      ...row,
      kategorija: inferSalonKategorija(row),
    }))
    error = legacy.error
  }

  if (error) {
    console.error('[admin/saloni] GET error:', error.message)
    return NextResponse.json({ error: 'Učitavanje salona nije uspjelo.' }, { status: 400 })
  }

  return NextResponse.json({ saloni: data || [] })
}

/** Ažuriranje salona po id — samo platform admin. */
export async function PATCH(request: Request) {
  const rl = await rateLimitByIpDistributed(request, 'admin-saloni-write', { maxRequests: 30, windowMs: 60_000 })
  if (!rl.ok) return NextResponse.json({ error: 'Previše zahtjeva.' }, { status: 429 })

  const auth = await verifyPlatformAdmin(request)
  if (!auth.ok) return adminErrorResponse(auth)

  if (!hasServiceRoleKey()) {
    return NextResponse.json({ error: 'Server nije konfigurisan.' }, { status: 503 })
  }

  const admin = getServerSupabaseClient()
  if (!admin) {
    return NextResponse.json({ error: 'Servis nije dostupan.' }, { status: 500 })
  }

  try {
    const rawBody = await request.json().catch(() => null)
    const parsed = adminSalonPatchSchema.safeParse(rawBody)
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Neispravni podaci salona.' },
        { status: 400 },
      )
    }

    const { id: salonId, ...updateFields } = parsed.data
    const update: Record<string, unknown> = {}
    for (const [k, v] of Object.entries(updateFields)) {
      if (v !== undefined) update[k] = v
    }

    if ('kategorija' in update) {
      if (update.kategorija === null || update.kategorija === '') {
        delete update.kategorija
      } else {
        const normCat = normalizeSalonKategorija(update.kategorija)
        if (!normCat) {
          return NextResponse.json(
            { error: 'Dozvoljene kategorije su: frizeri, kozmetika, grumeri, veterinari.' },
            { status: 400 },
          )
        }
        update.kategorija = normCat
      }
    }

    if (('kategorija' in update || 'slug' in update) && !('landing_page' in update)) {
      const { data: curr } = await admin
        .from('saloni')
        .select('slug, tip, naziv')
        .eq('id', salonId)
        .maybeSingle()
      const effSlug = (typeof update.slug === 'string' ? update.slug : curr?.slug) || ''
      const effKat =
        normalizeSalonKategorija(update.kategorija) ||
        inferSalonKategorija({ tip: (update.tip as string) ?? curr?.tip, naziv: (update.naziv as string) ?? curr?.naziv })
      if (effSlug) {
        update.landing_page = buildSalonPublicUrl(effSlug, CANONICAL_SITE_URL, effKat)
      }
    }

    if (Object.keys(update).length === 0) {
      return NextResponse.json({ error: 'Nema polja za ažuriranje.' }, { status: 400 })
    }

    let { data, error } = await admin
      .from('saloni')
      .update(update)
      .eq('id', salonId)
      .select(SALON_SELECT)
      .single()

    if (error && /kategorija|column|schema cache/i.test(error.message)) {
      const legacyUpdate = { ...update }
      delete legacyUpdate.kategorija
      const retry = await admin
        .from('saloni')
        .update(legacyUpdate)
        .eq('id', salonId)
        .select(SALON_SELECT_LEGACY)
        .single()
      data = retry.data ? { ...retry.data, kategorija: inferSalonKategorija(retry.data) } : null
      error = retry.error
    }

    if (error) {
      console.error('[admin/saloni] PATCH error:', error.message)
      return NextResponse.json({ error: 'Ažuriranje salona nije uspjelo.' }, { status: 400 })
    }

    return NextResponse.json({ salon: data })
  } catch (e) {
    console.error('[admin/saloni] PATCH unexpected:', e instanceof Error ? e.message : e)
    return NextResponse.json({ error: 'Greška na serveru.' }, { status: 500 })
  }
}
