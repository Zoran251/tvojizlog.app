import { NextResponse } from 'next/server'
import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { getPublicSupabaseEnv } from '@/lib/env-supabase'
import { getServerSupabaseClient } from '@/lib/server-supabase'
import { getBearerToken, isValidUuid, resolveOwnedSalon } from '@/lib/salon-auth'
import { SUPABASE_PUBLIC_ENV_MISSING } from '@/lib/supabase-service-role-hint'

export const dynamic = 'force-dynamic'

const ALLOWED_SPECIES = new Set(['pas', 'macka', 'ostalo', 'kosa', 'koza', 'tretman'])

function getAnonClient() {
  const { url, anonKey, ok } = getPublicSupabaseEnv()
  if (!ok) return null
  return createClient(url, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
}

function getUserClient(token: string) {
  const { url, anonKey, ok } = getPublicSupabaseEnv()
  if (!ok) return null
  return createClient(url, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: `Bearer ${token}` } },
  })
}

async function authenticateSalonOwner(request: Request) {
  const { ok: envOk } = getPublicSupabaseEnv()
  if (!envOk) {
    return { errorRes: NextResponse.json({ error: SUPABASE_PUBLIC_ENV_MISSING }, { status: 500 }) }
  }
  const token = getBearerToken(request)
  if (!token) {
    return { errorRes: NextResponse.json({ error: 'Niste prijavljeni.' }, { status: 401 }) }
  }
  const anon = getAnonClient()
  const userClient = getUserClient(token)
  if (!anon || !userClient) {
    return { errorRes: NextResponse.json({ error: SUPABASE_PUBLIC_ENV_MISSING }, { status: 500 }) }
  }
  const { data: userData, error: userErr } = await anon.auth.getUser(token)
  if (userErr || !userData.user) {
    return { errorRes: NextResponse.json({ error: 'Sesija je istekla. Prijavite se ponovo.' }, { status: 401 }) }
  }

  const db = getServerSupabaseClient() || userClient
  const owned = await resolveOwnedSalon(db, userData.user, 'id, naziv')
  if (!owned.ok) {
    return { errorRes: NextResponse.json({ error: owned.error }, { status: owned.status }) }
  }
  return { db, salonId: owned.salon.id }
}

function normalizePhoneCompare(phone: string): string {
  return phone.replace(/[\s\-()]/g, '').replace(/^\+/, '').trim()
}

async function resolveOrCreateOwnerClientId(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  db: SupabaseClient<any, any, any>,
  salonId: string,
  ownerName?: string | null,
  ownerPhone?: string | null,
): Promise<string | null> {
  const ime = (ownerName || '').trim()
  const telefon = (ownerPhone || '').trim()
  if (!ime || !telefon) return null

  const norm = normalizePhoneCompare(telefon)
  const { data: existingList } = await db
    .from('salon_clients')
    .select('id, telefon, ime')
    .eq('salon_id', salonId)
    .limit(500)

  const match = (existingList || []).find(
    (c: { id: string; telefon?: string | null }) =>
      c.telefon && normalizePhoneCompare(c.telefon) === norm,
  )
  if (match) {
    if (ime && match.ime !== ime) {
      await db.from('salon_clients').update({ ime }).eq('id', match.id)
    }
    return match.id
  }

  const { data: created, error } = await db
    .from('salon_clients')
    .insert({
      salon_id: salonId,
      ime: ime.slice(0, 120),
      telefon: telefon.slice(0, 40),
    })
    .select('id')
    .single()

  if (!error && created?.id) return String(created.id)
  return null
}

function isMissingPetsTable(message: string): boolean {
  return /relation .*pets.* does not exist|schema cache/i.test(message)
}

export async function GET(request: Request) {
  const auth = await authenticateSalonOwner(request)
  if ('errorRes' in auth) return auth.errorRes
  const { db, salonId } = auth

  const { data, error } = await db
    .from('pets')
    .select('id, business_id, client_id, name, species, breed, weight_kg, allergies_behavior, consent_id, retention_until, created_at, updated_at, salon_clients(id, ime, telefon)')
    .eq('business_id', salonId)
    .is('deleted_at', null)
    .order('created_at', { ascending: false })

  if (error) {
    if (isMissingPetsTable(error.message)) {
      return NextResponse.json({ pets: [], migrationRequired: true })
    }
    return NextResponse.json({ error: 'Greška pri učitavanju kartona.' }, { status: 500 })
  }

  return NextResponse.json({ pets: data || [], migrationRequired: false })
}

export async function POST(request: Request) {
  const auth = await authenticateSalonOwner(request)
  if ('errorRes' in auth) return auth.errorRes
  const { db, salonId } = auth

  let body: {
    name?: string
    species?: string
    breed?: string | null
    weight_kg?: number | string | null
    allergies_behavior?: string | null
    owner_name?: string | null
    owner_phone?: string | null
    client_id?: string | null
  }
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Neispravan format zahtjeva.' }, { status: 400 })
  }

  const name = typeof body.name === 'string' ? body.name.trim() : ''
  if (name.length < 1 || name.length > 100) {
    return NextResponse.json({ error: 'Unesite ime ljubimca (1–100 znakova).' }, { status: 400 })
  }

  const speciesRaw = typeof body.species === 'string' ? body.species.trim().toLowerCase() : 'pas'
  const species = ALLOWED_SPECIES.has(speciesRaw) ? speciesRaw : 'pas'
  const breed = typeof body.breed === 'string' && body.breed.trim() ? body.breed.trim().slice(0, 120) : null

  let weightKg: number | null = null
  if (body.weight_kg !== null && body.weight_kg !== undefined && String(body.weight_kg).trim() !== '') {
    const parsed = Number(String(body.weight_kg).replace(',', '.'))
    if (!Number.isFinite(parsed) || parsed < 0 || parsed > 500) {
      return NextResponse.json({ error: 'Kilaža mora biti između 0 i 500 kg.' }, { status: 400 })
    }
    weightKg = Number(parsed.toFixed(2))
  }

  const allergiesBehavior =
    typeof body.allergies_behavior === 'string' && body.allergies_behavior.trim()
      ? body.allergies_behavior.trim().slice(0, 600)
      : null

  let clientId: string | null =
    typeof body.client_id === 'string' && isValidUuid(body.client_id) ? body.client_id : null
  if (!clientId) {
    clientId = await resolveOrCreateOwnerClientId(db, salonId, body.owner_name, body.owner_phone)
  }

  const { data: inserted, error } = await db
    .from('pets')
    .insert({
      business_id: salonId,
      client_id: clientId,
      name,
      species,
      breed,
      weight_kg: weightKg,
      allergies_behavior: allergiesBehavior,
    })
    .select('id, business_id, client_id, name, species, breed, weight_kg, allergies_behavior, consent_id, retention_until, created_at, updated_at, salon_clients(id, ime, telefon)')
    .single()

  if (error) {
    if (isMissingPetsTable(error.message)) {
      return NextResponse.json(
        { error: 'Tabela za kartone ljubimaca nije još kreirana u Supabase bazi (pokrenite migraciju 2026-12-13_korak_a_comprehensive.sql).' },
        { status: 503 },
      )
    }
    return NextResponse.json({ error: error.message || 'Nije moguće sačuvati karton.' }, { status: 500 })
  }

  return NextResponse.json({ pet: inserted }, { status: 201 })
}

export async function PATCH(request: Request) {
  const auth = await authenticateSalonOwner(request)
  if ('errorRes' in auth) return auth.errorRes
  const { db, salonId } = auth

  let body: {
    id?: string
    name?: string
    species?: string
    breed?: string | null
    weight_kg?: number | string | null
    allergies_behavior?: string | null
    owner_name?: string | null
    owner_phone?: string | null
  }
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Neispravan format zahtjeva.' }, { status: 400 })
  }

  const id = typeof body.id === 'string' ? body.id.trim() : ''
  if (!isValidUuid(id)) {
    return NextResponse.json({ error: 'Neispravan ID kartona.' }, { status: 400 })
  }

  const patch: Record<string, unknown> = {
    updated_at: new Date().toISOString(),
  }

  if (typeof body.name === 'string') {
    const clean = body.name.trim()
    if (!clean || clean.length > 100) {
      return NextResponse.json({ error: 'Unesite ispravno ime ljubimca.' }, { status: 400 })
    }
    patch.name = clean
  }
  if (typeof body.species === 'string') {
    const sp = body.species.trim().toLowerCase()
    if (ALLOWED_SPECIES.has(sp)) patch.species = sp
  }
  if (body.breed !== undefined) {
    patch.breed = typeof body.breed === 'string' && body.breed.trim() ? body.breed.trim().slice(0, 120) : null
  }
  if (body.weight_kg !== undefined) {
    if (body.weight_kg === null || String(body.weight_kg).trim() === '') {
      patch.weight_kg = null
    } else {
      const parsed = Number(String(body.weight_kg).replace(',', '.'))
      if (!Number.isFinite(parsed) || parsed < 0 || parsed > 500) {
        return NextResponse.json({ error: 'Kilaža mora biti između 0 i 500 kg.' }, { status: 400 })
      }
      patch.weight_kg = Number(parsed.toFixed(2))
    }
  }
  if (body.allergies_behavior !== undefined) {
    patch.allergies_behavior =
      typeof body.allergies_behavior === 'string' && body.allergies_behavior.trim()
        ? body.allergies_behavior.trim().slice(0, 600)
        : null
  }

  if (body.owner_name && body.owner_phone) {
    const cid = await resolveOrCreateOwnerClientId(db, salonId, body.owner_name, body.owner_phone)
    if (cid) patch.client_id = cid
  }

  const { data: updated, error } = await db
    .from('pets')
    .update(patch)
    .eq('id', id)
    .eq('business_id', salonId)
    .select('id, business_id, client_id, name, species, breed, weight_kg, allergies_behavior, consent_id, retention_until, created_at, updated_at, salon_clients(id, ime, telefon)')
    .single()

  if (error || !updated) {
    return NextResponse.json({ error: error?.message || 'Ažuriranje kartona nije uspjelo.' }, { status: 500 })
  }

  return NextResponse.json({ pet: updated })
}

export async function DELETE(request: Request) {
  const auth = await authenticateSalonOwner(request)
  if ('errorRes' in auth) return auth.errorRes
  const { db, salonId } = auth

  const { searchParams } = new URL(request.url)
  const id = (searchParams.get('id') || '').trim()
  if (!isValidUuid(id)) {
    return NextResponse.json({ error: 'Neispravan ID kartona.' }, { status: 400 })
  }

  const { error } = await db
    .from('pets')
    .update({ deleted_at: new Date().toISOString() })
    .eq('id', id)
    .eq('business_id', salonId)

  if (error) {
    return NextResponse.json({ error: 'Brisanje kartona nije uspjelo.' }, { status: 500 })
  }

  return NextResponse.json({ ok: true })
}
