import { NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { getPublicSupabaseEnv } from '@/lib/env-supabase'
import { getServerSupabaseClient } from '@/lib/server-supabase'
import { getBearerToken, isValidUuid, resolveOwnedSalon } from '@/lib/salon-auth'
import { SUPABASE_PUBLIC_ENV_MISSING } from '@/lib/supabase-service-role-hint'

export const dynamic = 'force-dynamic'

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

function isMissingVisitsTable(message: string): boolean {
  return /relation .*visit_records.* does not exist|schema cache/i.test(message)
}

export async function GET(request: Request) {
  const auth = await authenticateSalonOwner(request)
  if ('errorRes' in auth) return auth.errorRes
  const { db, salonId } = auth

  const { data, error } = await db
    .from('visit_records')
    .select('id, business_id, appointment_id, pet_id, client_id, performed_by, summary, findings, recommendation, next_check_date, created_at, updated_at, pets(id, name, species, breed), zaposleni(id, ime)')
    .eq('business_id', salonId)
    .order('created_at', { ascending: false })
    .limit(250)

  if (error) {
    if (isMissingVisitsTable(error.message)) {
      return NextResponse.json({ visits: [], migrationRequired: true })
    }
    return NextResponse.json({ error: 'Greška pri učitavanju evidencije posjeta.' }, { status: 500 })
  }

  return NextResponse.json({ visits: data || [], migrationRequired: false })
}

export async function POST(request: Request) {
  const auth = await authenticateSalonOwner(request)
  if ('errorRes' in auth) return auth.errorRes
  const { db, salonId } = auth

  let body: {
    pet_id?: string | null
    appointment_id?: string | null
    performed_by?: string | null
    summary?: string
    findings?: string | null
    recommendation?: string | null
    next_check_date?: string | null
  }
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Neispravan format zahtjeva.' }, { status: 400 })
  }

  const summary = typeof body.summary === 'string' ? body.summary.trim() : ''
  if (summary.length < 2 || summary.length > 240) {
    return NextResponse.json({ error: 'Unesite naziv zahvata / pregleda (2–240 znakova).' }, { status: 400 })
  }

  const petId = typeof body.pet_id === 'string' && isValidUuid(body.pet_id) ? body.pet_id : null
  const appointmentId =
    typeof body.appointment_id === 'string' && isValidUuid(body.appointment_id) ? body.appointment_id : null
  const performedBy =
    typeof body.performed_by === 'string' && isValidUuid(body.performed_by) ? body.performed_by : null

  let clientId: string | null = null
  if (petId) {
    const { data: petRow } = await db
      .from('pets')
      .select('client_id')
      .eq('id', petId)
      .eq('business_id', salonId)
      .maybeSingle()
    if (petRow?.client_id) clientId = String(petRow.client_id)
  }

  const nextCheckDate =
    typeof body.next_check_date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(body.next_check_date.trim())
      ? body.next_check_date.trim()
      : null

  const { data: inserted, error } = await db
    .from('visit_records')
    .insert({
      business_id: salonId,
      pet_id: petId,
      appointment_id: appointmentId,
      client_id: clientId,
      performed_by: performedBy,
      summary,
      findings: typeof body.findings === 'string' && body.findings.trim() ? body.findings.trim().slice(0, 1500) : null,
      recommendation:
        typeof body.recommendation === 'string' && body.recommendation.trim()
          ? body.recommendation.trim().slice(0, 1000)
          : null,
      next_check_date: nextCheckDate,
    })
    .select('id, business_id, appointment_id, pet_id, client_id, performed_by, summary, findings, recommendation, next_check_date, created_at, updated_at, pets(id, name, species, breed), zaposleni(id, ime)')
    .single()

  if (error) {
    if (isMissingVisitsTable(error.message)) {
      return NextResponse.json(
        { error: 'Tabela za evidenciju posjeta nije još kreirana u Supabase bazi (pokrenite migraciju 2026-12-13_korak_a_comprehensive.sql).' },
        { status: 503 },
      )
    }
    return NextResponse.json({ error: error.message || 'Nije moguće sačuvati posjetu.' }, { status: 500 })
  }

  return NextResponse.json({ visit: inserted }, { status: 201 })
}

export async function PATCH(request: Request) {
  const auth = await authenticateSalonOwner(request)
  if ('errorRes' in auth) return auth.errorRes
  const { db, salonId } = auth

  let body: {
    id?: string
    summary?: string
    findings?: string | null
    recommendation?: string | null
    next_check_date?: string | null
  }
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Neispravan format zahtjeva.' }, { status: 400 })
  }

  const id = typeof body.id === 'string' ? body.id.trim() : ''
  if (!isValidUuid(id)) {
    return NextResponse.json({ error: 'Neispravan ID posjete.' }, { status: 400 })
  }

  const patch: Record<string, unknown> = {
    updated_at: new Date().toISOString(),
  }
  if (typeof body.summary === 'string') {
    const clean = body.summary.trim()
    if (clean.length < 2 || clean.length > 240) {
      return NextResponse.json({ error: 'Unesite naziv zahvata / pregleda (2–240 znakova).' }, { status: 400 })
    }
    patch.summary = clean
  }
  if (body.findings !== undefined) {
    patch.findings =
      typeof body.findings === 'string' && body.findings.trim() ? body.findings.trim().slice(0, 1500) : null
  }
  if (body.recommendation !== undefined) {
    patch.recommendation =
      typeof body.recommendation === 'string' && body.recommendation.trim()
        ? body.recommendation.trim().slice(0, 1000)
        : null
  }
  if (body.next_check_date !== undefined) {
    patch.next_check_date =
      typeof body.next_check_date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(body.next_check_date.trim())
        ? body.next_check_date.trim()
        : null
  }

  const { data: updated, error } = await db
    .from('visit_records')
    .update(patch)
    .eq('id', id)
    .eq('business_id', salonId)
    .select('id, business_id, appointment_id, pet_id, client_id, performed_by, summary, findings, recommendation, next_check_date, created_at, updated_at, pets(id, name, species, breed), zaposleni(id, ime)')
    .single()

  if (error || !updated) {
    return NextResponse.json({ error: error?.message || 'Ažuriranje posjete nije uspjelo.' }, { status: 500 })
  }

  return NextResponse.json({ visit: updated })
}

export async function DELETE(request: Request) {
  const auth = await authenticateSalonOwner(request)
  if ('errorRes' in auth) return auth.errorRes
  const { db, salonId } = auth

  const { searchParams } = new URL(request.url)
  const id = (searchParams.get('id') || '').trim()
  if (!isValidUuid(id)) {
    return NextResponse.json({ error: 'Neispravan ID posjete.' }, { status: 400 })
  }

  const { error } = await db
    .from('visit_records')
    .delete()
    .eq('id', id)
    .eq('business_id', salonId)

  if (error) {
    return NextResponse.json({ error: 'Brisanje zapisa posjete nije uspjelo.' }, { status: 500 })
  }

  return NextResponse.json({ ok: true })
}
