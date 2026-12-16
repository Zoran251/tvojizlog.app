import { cache } from 'react'
import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { getPublicSupabaseEnv } from '@/lib/env-supabase'
import { getServerSupabaseClient, hasServiceRoleKey } from '@/lib/server-supabase'
import { buildSalonCanonicalPath } from '@/lib/public-site-url'
import { inferSalonKategorija, type SalonKategorija } from '@/lib/salon-categories'
import { UUID_REGEX } from '@/lib/validation'
import type { Lojalnost, RecenzijaItem, Salon, SalonSlika, Usluga, Zaposleni } from '@/app/salon/[slug]/types'

const PUBLIC_SALON_COLUMNS =
  'id, naziv, slug, telefon, adresa, grad, opis, logo_url, boja_primarna, boja_sekundarna, boja_akcent, boja_font, tip, kategorija, radno_od, radno_do, radni_dani_od, radni_dani_do, subota_od, subota_do, nedelja_od, nedelja_do, nedelja_zatvoreno'

const PUBLIC_SALON_COLUMNS_NO_CAT =
  'id, naziv, slug, telefon, adresa, grad, opis, logo_url, boja_primarna, boja_sekundarna, boja_akcent, boja_font, tip, radno_od, radno_do, radni_dani_od, radni_dani_do, subota_od, subota_do, nedelja_od, nedelja_do, nedelja_zatvoreno'

const PUBLIC_SALON_COLUMNS_WITH_ACTIVE = `${PUBLIC_SALON_COLUMNS}, aktivan`

const LEGACY_PUBLIC_SALON_COLUMNS =
  'id, naziv, slug, telefon, adresa, grad, opis, logo_url, boja_primarna, boja_sekundarna, boja_akcent, boja_font, tip, radno_od, radno_do'

function createAnonServerClient(): SupabaseClient | null {
  const { url, anonKey, ok } = getPublicSupabaseEnv()
  if (!ok) return null
  return createClient(url, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
}

function normalizeSlugCandidate(raw: string): string {
  let decoded = raw
  try {
    decoded = decodeURIComponent(raw)
  } catch {
    // keep raw
  }
  return decoded.trim().replace(/^\/+|\/+$/g, '').toLowerCase()
}

type RawSalonRecord = Salon & { aktivan?: boolean | null }

function withResolvedCategory(row: RawSalonRecord, fallbackSlug: string): Salon {
  const { aktivan: _aktivan, ...publicSalon } = row
  void _aktivan
  return {
    ...publicSalon,
    slug: publicSalon.slug || fallbackSlug,
    kategorija: inferSalonKategorija(publicSalon),
  }
}

async function querySalonByField(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  client: SupabaseClient<any, any, any>,
  table: 'saloni' | 'saloni_public',
  columns: string,
  slug: string,
): Promise<{ data: RawSalonRecord | null; schemaError: boolean }> {
  const runEq = async (col: string, val: string, op: 'eq' | 'ilike' = 'eq') => {
    const q = client.from(table).select(columns)
    const filtered = op === 'ilike' ? q.ilike(col, val) : q.eq(col, val)
    return filtered.limit(1).maybeSingle()
  }

  let res = await runEq('slug', slug, 'eq')
  if (!res.error && res.data) {
    return { data: res.data as unknown as RawSalonRecord, schemaError: false }
  }

  if (res.error && /saloni_public|relation|does not exist|column|schema cache/i.test(res.error.message)) {
    return { data: null, schemaError: true }
  }

  res = await runEq('slug', slug, 'ilike')
  if (!res.error && res.data) {
    return { data: res.data as unknown as RawSalonRecord, schemaError: false }
  }

  if (UUID_REGEX.test(slug)) {
    res = await runEq('id', slug, 'eq')
    if (!res.error && res.data) {
      return { data: res.data as unknown as RawSalonRecord, schemaError: false }
    }
  }

  // Fallback za starije zapise kojima je bio upisan samo landing_page bez sluga
  const byLanding = await client
    .from(table)
    .select(columns)
    .or(`landing_page.ilike.%/salon/${slug}%,landing_page.ilike.%/${slug}`)
    .limit(1)
    .maybeSingle()

  if (!byLanding.error && byLanding.data) {
    return { data: byLanding.data as unknown as RawSalonRecord, schemaError: false }
  }

  return { data: null, schemaError: false }
}

async function findPublicSalon(rawSlug: string): Promise<{
  salon: Salon | null
  client: SupabaseClient | null
}> {
  const slug = normalizeSlugCandidate(rawSlug)
  if (!slug) return { salon: null, client: null }

  // 1) Server service role client zaobilazi RLS na public.saloni, ali vraća isključivo javne kolone
  if (hasServiceRoleKey()) {
    const srv = getServerSupabaseClient()
    if (srv) {
      let lookup = await querySalonByField(srv, 'saloni', PUBLIC_SALON_COLUMNS_WITH_ACTIVE, slug)
      if (lookup.schemaError) {
        lookup = await querySalonByField(srv, 'saloni', `${PUBLIC_SALON_COLUMNS_NO_CAT}, aktivan`, slug)
      }
      if (lookup.schemaError) {
        lookup = await querySalonByField(srv, 'saloni', `${LEGACY_PUBLIC_SALON_COLUMNS}, aktivan`, slug)
      }
      if (lookup.schemaError) {
        lookup = await querySalonByField(srv, 'saloni', LEGACY_PUBLIC_SALON_COLUMNS, slug)
      }
      if (lookup.data) {
        if (lookup.data.aktivan === false) {
          return { salon: null, client: srv }
        }
        return {
          salon: withResolvedCategory(lookup.data, slug),
          client: srv,
        }
      }
    }
  }

  // 2) Fallback: javni anon klijent (saloni_public view, RPC ili saloni)
  const anon = createAnonServerClient()
  if (!anon) return { salon: null, client: null }

  const rpcRes = await anon.rpc('get_public_salon_by_slug', { p_slug: slug })
  if (!rpcRes.error && Array.isArray(rpcRes.data) && rpcRes.data[0]) {
    const row = rpcRes.data[0] as RawSalonRecord
    return {
      salon: withResolvedCategory(row, slug),
      client: anon,
    }
  }

  let pubLookup = await querySalonByField(anon, 'saloni_public', PUBLIC_SALON_COLUMNS, slug)
  if (pubLookup.schemaError) {
    pubLookup = await querySalonByField(anon, 'saloni_public', PUBLIC_SALON_COLUMNS_NO_CAT, slug)
  }
  if (pubLookup.schemaError) {
    pubLookup = await querySalonByField(anon, 'saloni', PUBLIC_SALON_COLUMNS_WITH_ACTIVE, slug)
    if (pubLookup.schemaError) {
      pubLookup = await querySalonByField(anon, 'saloni', `${PUBLIC_SALON_COLUMNS_NO_CAT}, aktivan`, slug)
    }
    if (pubLookup.schemaError) {
      pubLookup = await querySalonByField(anon, 'saloni', LEGACY_PUBLIC_SALON_COLUMNS, slug)
    }
  }

  if (!pubLookup.data || pubLookup.data.aktivan === false) {
    return { salon: null, client: anon }
  }

  return {
    salon: withResolvedCategory(pubLookup.data, slug),
    client: anon,
  }
}

async function fetchUslugeForSalon(
  supabase: SupabaseClient,
  salonId: string,
): Promise<Usluga[]> {
  type UslugaRow = Usluga & { aktivan?: boolean | null }

  const primary = await supabase
    .from('usluge')
    .select('id, naziv, cijena, trajanje, opis, kategorija, slika_url, valuta, aktivan')
    .eq('salon_id', salonId)
    .order('created_at', { ascending: true })

  if (!primary.error) {
    return ((primary.data || []) as UslugaRow[]).filter((u) => u.aktivan !== false)
  }

  if (/column|schema cache/i.test(primary.error.message)) {
    const withoutValuta = await supabase
      .from('usluge')
      .select('id, naziv, cijena, trajanje, opis, kategorija, slika_url, aktivan')
      .eq('salon_id', salonId)
      .order('created_at', { ascending: true })

    if (!withoutValuta.error) {
      return ((withoutValuta.data || []) as UslugaRow[]).filter((u) => u.aktivan !== false)
    }

    const legacy = await supabase
      .from('usluge')
      .select('*')
      .eq('salon_id', salonId)

    if (!legacy.error) {
      return ((legacy.data || []) as UslugaRow[]).filter((u) => u.aktivan !== false)
    }
    console.error('[salon-page] usluge legacy fallback error:', legacy.error.message)
    return []
  }

  console.error('[salon-page] usluge query error:', primary.error.message)
  return []
}

export const resolvePublicSalonSummary = cache(
  async (
    rawSlug: string,
  ): Promise<{ id: string; slug: string; naziv: string; kategorija: SalonKategorija; canonicalPath: string } | null> => {
    const { salon } = await findPublicSalon(rawSlug)
    if (!salon) return null
    const cleanSlug = salon.slug || normalizeSlugCandidate(rawSlug)
    const kategorija = inferSalonKategorija(salon)
    return {
      id: salon.id,
      slug: cleanSlug,
      naziv: salon.naziv,
      kategorija,
      canonicalPath: buildSalonCanonicalPath({ ...salon, slug: cleanSlug, kategorija }),
    }
  },
)

export async function fetchSalonCanonicalMetaById(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  client: SupabaseClient<any, any, any>,
  salonId: string,
): Promise<{ naziv: string; slug: string | null; kategorija: SalonKategorija; canonicalPath: string }> {
  type RowShape = { naziv?: string | null; slug?: string | null; tip?: string | null; kategorija?: string | null }
  let row: RowShape | null = null
  const primary = await client
    .from('saloni')
    .select('naziv, slug, tip, kategorija')
    .eq('id', salonId)
    .maybeSingle()

  if (!primary.error) {
    row = (primary.data as unknown as RowShape | null) ?? null
  } else if (/kategorija|column|schema cache/i.test(primary.error.message)) {
    const legacy = await client
      .from('saloni')
      .select('naziv, slug, tip')
      .eq('id', salonId)
      .maybeSingle()
    row = (legacy.data as unknown as RowShape | null) ?? null
  }

  const naziv = row?.naziv ? String(row.naziv) : 'Salon'
  const slug = row?.slug ? String(row.slug) : null
  const kategorija = inferSalonKategorija({
    kategorija: row?.kategorija ?? null,
    tip: row?.tip ?? null,
    naziv,
  })
  return {
    naziv,
    slug,
    kategorija,
    canonicalPath: buildSalonCanonicalPath({ slug, kategorija }, salonId),
  }
}

export const getPublicSalonPageBundle = cache(async (rawSlug: string) => {
  const { salon, client } = await findPublicSalon(rawSlug)
  if (!salon || !client) {
    return {
      salon: null as Salon | null,
      usluge: [] as Usluga[],
      zaposleni: [] as Zaposleni[],
      lojalnost: null as Lojalnost | null,
      slike: [] as SalonSlika[],
      recenzije: [] as RecenzijaItem[],
    }
  }

  const [usluge, zaposleniRes, lojalnostRes, slikeRes, recenzijeRes] = await Promise.all([
    fetchUslugeForSalon(client, salon.id),
    client
      .from('zaposleni')
      .select('id, salon_id, ime, uloga, foto_url, aktivan, smjena_od, smjena_do, pauza_od, pauza_do')
      .eq('salon_id', salon.id)
      .eq('aktivan', true)
      .order('created_at', { ascending: true })
      .then((res) => ({ status: 'fulfilled' as const, value: res }), (reason) => ({ status: 'rejected' as const, reason })),
    client
      .from('lojalnost')
      .select('aktivan, tip, svaki_koji, vrijednost')
      .eq('salon_id', salon.id)
      .maybeSingle()
      .then((res) => ({ status: 'fulfilled' as const, value: res }), (reason) => ({ status: 'rejected' as const, reason })),
    client
      .from('salon_slike')
      .select('id, url, opis, redoslijed')
      .eq('salon_id', salon.id)
      .order('redoslijed', { ascending: true })
      .order('created_at', { ascending: true })
      .then((res) => ({ status: 'fulfilled' as const, value: res }), (reason) => ({ status: 'rejected' as const, reason })),
    client
      .from('recenzije')
      .select('id, client_id, ocjena, komentar, odgovor, odgovor_created_at, created_at, salon_clients ( ime )')
      .eq('salon_id', salon.id)
      .order('created_at', { ascending: false })
      .then((res) => ({ status: 'fulfilled' as const, value: res }), (reason) => ({ status: 'rejected' as const, reason })),
  ])

  let zaposleni: Zaposleni[] = []
  if (zaposleniRes.status === 'fulfilled') {
    if (!zaposleniRes.value.error) {
      zaposleni = (zaposleniRes.value.data || []) as Zaposleni[]
    } else if (/smjena_od|smjena_do|pauza_od|pauza_do|column|schema cache/i.test(zaposleniRes.value.error.message)) {
      const { data: legacyZaposleni, error: legacyErr } = await client
        .from('zaposleni')
        .select('id, salon_id, ime, uloga, foto_url, aktivan')
        .eq('salon_id', salon.id)
        .eq('aktivan', true)
        .order('created_at', { ascending: true })
      if (!legacyErr) {
        zaposleni = (legacyZaposleni || []) as Zaposleni[]
      }
    }
  }

  const lojalnost =
    lojalnostRes.status === 'fulfilled' && !lojalnostRes.value.error
      ? ((lojalnostRes.value.data || null) as Lojalnost | null)
      : null

  const slike =
    slikeRes.status === 'fulfilled' && !slikeRes.value.error
      ? ((slikeRes.value.data || []) as SalonSlika[])
      : []

  const recenzije =
    recenzijeRes.status === 'fulfilled' && !recenzijeRes.value.error
      ? ((recenzijeRes.value.data || []) as unknown as RecenzijaItem[])
      : []

  return { salon, usluge, zaposleni, lojalnost, slike, recenzije }
})
