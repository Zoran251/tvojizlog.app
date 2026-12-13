import { createClient } from '@supabase/supabase-js'
import { NextResponse } from 'next/server'
import { z } from 'zod'
import { getPublicSupabaseEnv } from '@/lib/env-supabase'
import { ensureSalonClientForCustomer } from '@/lib/ensure-customer-salon-client'
import { SUPABASE_PUBLIC_ENV_MISSING } from '@/lib/supabase-service-role-hint'
import { getServerSupabaseClient } from '@/lib/server-supabase'
import { fetchLatestAppeal, resolveActiveBlacklistStatus } from '@/lib/blacklist'
import { rateLimitByIpDistributed } from '@/lib/rate-limit'
import { getBearerToken } from '@/lib/salon-auth'
import { isUuid, UUID_REGEX } from '@/lib/validation'

function getAnonClient() {
  const { url: supabaseUrl, anonKey: supabaseAnonKey, ok } = getPublicSupabaseEnv()
  if (!ok) return null
  return createClient(supabaseUrl, supabaseAnonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
}

function getUserClient(authToken: string) {
  const { url: supabaseUrl, anonKey: supabaseAnonKey, ok } = getPublicSupabaseEnv()
  if (!ok) return null
  return createClient(supabaseUrl, supabaseAnonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: {
      headers: { Authorization: `Bearer ${authToken}` },
    },
  })
}

const patchMeSchema = z.object({
  ime: z.string().trim().min(1, 'Ime ne može biti prazno.').max(120).optional(),
  telefon: z.string().trim().min(5, 'Telefon je prekratak.').max(32).optional(),
  email: z.string().trim().email('Neispravna email adresa.').max(200).nullable().optional().or(z.literal('')),
  mark_notification_read: z.string().trim().regex(UUID_REGEX, 'Neispravan ID obavještenja.').optional(),
})

type AppointmentRow = {
  id: string
  datum_vrijeme: string
  status: string | null
  ime_klijenta?: string | null
  telefon_klijenta?: string | null
  usluga_id?: string | null
  zaposleni_id?: string | null
  napomena?: string | null
  usluge?: { naziv?: string | null } | { naziv?: string | null }[] | null
  zaposleni?: { ime?: string | null; foto_url?: string | null } | { ime?: string | null; foto_url?: string | null }[] | null
}

function firstEmbed<T>(value: T | T[] | null | undefined): T | null {
  if (Array.isArray(value)) return value[0] ?? null
  return value ?? null
}

/**
 * Profil kupca + obaveštenja — JWT (Authorization: Bearer) + RLS.
 */
export async function GET(request: Request) {
  try {
    const rl = await rateLimitByIpDistributed(request, 'clients-me-get', { maxRequests: 60, windowMs: 60_000 })
    if (!rl.ok) {
      return NextResponse.json({ error: 'Previše zahtjeva.' }, { status: 429 })
    }

    const { ok: envOk } = getPublicSupabaseEnv()
    if (!envOk) {
      return NextResponse.json({ error: SUPABASE_PUBLIC_ENV_MISSING }, { status: 500 })
    }

    const anonClient = getAnonClient()
    if (!anonClient) {
      return NextResponse.json({ error: SUPABASE_PUBLIC_ENV_MISSING }, { status: 500 })
    }

    const { searchParams } = new URL(request.url)
    const authToken = getBearerToken(request)
    const salonId = searchParams.get('salon_id')?.trim() || ''
    if (!authToken) {
      return NextResponse.json({ error: 'Autentifikacija je obavezna.' }, { status: 401 })
    }
    if (!salonId || !isUuid(salonId)) {
      return NextResponse.json({ error: 'Neispravan salon_id.' }, { status: 400 })
    }

    const { data: userData, error: userError } = await anonClient.auth.getUser(authToken)
    if (userError || !userData.user) {
      return NextResponse.json({ error: 'Nevažeća sesija.' }, { status: 401 })
    }

    const userClient = getUserClient(authToken)
    if (!userClient) {
      return NextResponse.json({ error: SUPABASE_PUBLIC_ENV_MISSING }, { status: 500 })
    }

    const ensured = await ensureSalonClientForCustomer(userClient, salonId, userData.user)
    if (!ensured.ok) {
      return NextResponse.json({ error: ensured.error }, { status: ensured.status })
    }
    const clientData = ensured.client

    const includeAllNotifications = searchParams.get('notifications') === 'all'
    let notifQuery = userClient
      .from('notifications')
      .select('id, title, body, tip, created_at, read_at, appointment_id')
      .eq('client_id', clientData.id)
      .order('created_at', { ascending: false })
    if (!includeAllNotifications) {
      notifQuery = notifQuery.limit(30)
    } else {
      notifQuery = notifQuery.limit(100)
    }

    const [appointmentsInitial, loyaltyResult, notifResult, blacklistResult] = await Promise.all([
      userClient
        .from('termini')
        .select('id, datum_vrijeme, status, ime_klijenta, telefon_klijenta, usluga_id, zaposleni_id, napomena, usluge(naziv), zaposleni(ime, foto_url)')
        .eq('salon_id', salonId)
        .eq('client_id', clientData.id)
        .order('datum_vrijeme', { ascending: false })
        .limit(100),
      userClient
        .from('loyalty_accounts')
        .select('visits_count, progress_percent, reward_ready')
        .eq('salon_id', salonId)
        .eq('client_id', clientData.id)
        .maybeSingle(),
      notifQuery,
      userClient.rpc('je_auth_blokiran', {
        p_uid: userData.user.id,
      }),
    ])

    let appointments = appointmentsInitial.data as AppointmentRow[] | null
    let appointmentsError = appointmentsInitial.error

    if (appointmentsError && /zaposleni_id|zaposleni|schema cache/i.test(appointmentsError.message)) {
      const retry = await userClient
        .from('termini')
        .select('id, datum_vrijeme, status, ime_klijenta, telefon_klijenta, usluga_id, napomena, usluge(naziv)')
        .eq('salon_id', salonId)
        .eq('client_id', clientData.id)
        .order('datum_vrijeme', { ascending: false })
        .limit(100)
      appointments = retry.data as AppointmentRow[] | null
      appointmentsError = retry.error
    }

    if (appointmentsError) {
      console.error('[clients/me] appointments error:', appointmentsError.message)
      return NextResponse.json({ error: 'Učitavanje termina nije uspjelo.' }, { status: 500 })
    }

    const { data: loyaltyData, error: loyaltyError } = loyaltyResult
    const loyaltyMissing =
      loyaltyError &&
      /loyalty_accounts|schema cache|does not exist/i.test(loyaltyError.message)
    if (loyaltyError && !loyaltyMissing) {
      console.error('[clients/me] loyalty error:', loyaltyError.message)
      return NextResponse.json({ error: 'Učitavanje lojalnosti nije uspjelo.' }, { status: 500 })
    }

    const { data: notifRows, error: notifErr } = notifResult
    if (notifErr) {
      console.error('[clients/me] notifications error:', notifErr.message)
      return NextResponse.json({ error: 'Učitavanje obavještenja nije uspjelo.' }, { status: 500 })
    }

    const allAppointments = (appointments || []).map((appointment) => ({
      ...appointment,
      usluge: firstEmbed(appointment.usluge),
      zaposleni: firstEmbed(appointment.zaposleni),
    }))
    const stats = {
      ukupnoTermina: allAppointments.length,
      potvrdjeni: allAppointments.filter((a) => a.status === 'potvrđen').length,
      cekaju: allAppointments.filter((a) => a.status !== 'potvrđen' && a.status !== 'otkazan').length,
    }

    const { data: bookingBlocked, error: blErr } = blacklistResult
    let booking_blocked = !blErr && bookingBlocked === true
    let blacklist_status = null
    let latest_appeal = null

    const srv = getServerSupabaseClient()
    if (srv) {
      const resolved = await resolveActiveBlacklistStatus(srv, {
        authUserId: userData.user.id,
        telefon: clientData.telefon,
      })
      booking_blocked = resolved.blocked
      if (resolved.blocked) {
        blacklist_status = resolved
        latest_appeal = await fetchLatestAppeal(srv, {
          blacklistId: resolved.blacklist_id,
          authUserId: userData.user.id,
          telefon: resolved.telefon || clientData.telefon,
        })
      }
    }

    return NextResponse.json({
      client: clientData,
      stats,
      booking_blocked,
      blacklist_status,
      latest_appeal,
      loyalty:
        loyaltyData && !loyaltyError
          ? loyaltyData
          : { visits_count: 0, progress_percent: 0, reward_ready: false },
      appointments: allAppointments.slice(0, 6),
      notifications: notifRows || [],
    })
  } catch (error) {
    console.error('[clients/me] GET error:', error instanceof Error ? error.message : error)
    return NextResponse.json({ error: 'Greška servera.' }, { status: 500 })
  }
}

/**
 * Ažuriranje podataka kupca ili označavanje obaveštenja kao pročitanog.
 */
export async function PATCH(request: Request) {
  try {
    const rl = await rateLimitByIpDistributed(request, 'clients-me-patch', { maxRequests: 30, windowMs: 60_000 })
    if (!rl.ok) {
      return NextResponse.json({ error: 'Previše zahtjeva.' }, { status: 429 })
    }

    const { ok: envOk } = getPublicSupabaseEnv()
    if (!envOk) {
      return NextResponse.json({ error: SUPABASE_PUBLIC_ENV_MISSING }, { status: 500 })
    }

    const anonClient = getAnonClient()
    if (!anonClient) {
      return NextResponse.json({ error: SUPABASE_PUBLIC_ENV_MISSING }, { status: 500 })
    }

    const authToken = getBearerToken(request)
    const url = new URL(request.url)
    const salonId = url.searchParams.get('salon_id')?.trim() || ''
    if (!authToken) {
      return NextResponse.json({ error: 'Autentifikacija je obavezna.' }, { status: 401 })
    }
    if (!salonId || !isUuid(salonId)) {
      return NextResponse.json({ error: 'Neispravan salon_id.' }, { status: 400 })
    }

    const { data: userData, error: userError } = await anonClient.auth.getUser(authToken)
    if (userError || !userData.user) {
      return NextResponse.json({ error: 'Nevažeća sesija.' }, { status: 401 })
    }

    const userClient = getUserClient(authToken)
    if (!userClient) {
      return NextResponse.json({ error: SUPABASE_PUBLIC_ENV_MISSING }, { status: 500 })
    }

    const ensured = await ensureSalonClientForCustomer(userClient, salonId, userData.user)
    if (!ensured.ok) {
      return NextResponse.json({ error: ensured.error }, { status: ensured.status })
    }
    const clientData = ensured.client

    const rawBody = await request.json().catch(() => null)
    const parsed = patchMeSchema.safeParse(rawBody)
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Neispravni podaci.' },
        { status: 400 },
      )
    }

    const body = parsed.data

    if (body.mark_notification_read) {
      const { error: upErr } = await userClient
        .from('notifications')
        .update({ read_at: new Date().toISOString() })
        .eq('id', body.mark_notification_read)
        .eq('client_id', clientData.id)

      if (upErr) {
        console.error('[clients/me] mark read error:', upErr.message)
        return NextResponse.json({ error: 'Ažuriranje obavještenja nije uspjelo.' }, { status: 500 })
      }
      return NextResponse.json({ success: true })
    }

    const patch: Record<string, string | null> = {}
    if (body.ime !== undefined) patch.ime = body.ime
    if (body.telefon !== undefined) patch.telefon = body.telefon
    if (body.email !== undefined) patch.email = body.email === '' ? null : body.email

    if (Object.keys(patch).length === 0) {
      return NextResponse.json({ error: 'Nema podataka za izmjenu.' }, { status: 400 })
    }

    const { error: updErr } = await userClient.from('salon_clients').update(patch).eq('id', clientData.id)

    if (updErr) {
      console.error('[clients/me] update profile error:', updErr.message)
      return NextResponse.json({ error: 'Čuvanje podataka nije uspjelo.' }, { status: 500 })
    }
    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('[clients/me] PATCH error:', error instanceof Error ? error.message : error)
    return NextResponse.json({ error: 'Greška servera.' }, { status: 500 })
  }
}
