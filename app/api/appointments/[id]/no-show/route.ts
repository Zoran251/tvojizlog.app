import { NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { getPublicSupabaseEnv } from '@/lib/env-supabase'
import { getServerSupabaseClient } from '@/lib/server-supabase'
import { rateLimitByIpDistributed } from '@/lib/rate-limit'
import { getBearerToken, resolveOwnedSalon } from '@/lib/salon-auth'
import { isUuid } from '@/lib/validation'

type RouteCtx = { params: Promise<{ id: string }> }

export async function POST(request: Request, context: RouteCtx) {
  try {
    const rl = await rateLimitByIpDistributed(request, 'appointments-no-show', {
      maxRequests: 30,
      windowMs: 60_000,
    })
    if (!rl.ok) {
      return NextResponse.json({ error: 'Previše zahtjeva.' }, { status: 429 })
    }

    const terminId = (await context.params).id?.trim() || ''
    if (!terminId || !isUuid(terminId)) {
      return NextResponse.json({ error: 'Nevažeći format ID-a.' }, { status: 400 })
    }

    const authToken = getBearerToken(request)
    if (!authToken) {
      return NextResponse.json({ error: 'Autentifikacija je obavezna.' }, { status: 401 })
    }

    const { url, anonKey, ok: envOk } = getPublicSupabaseEnv()
    if (!envOk) {
      return NextResponse.json({ error: 'Server nije konfigurisan.' }, { status: 500 })
    }

    const anonClient = createClient(url, anonKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    })
    const { data: userData, error: userError } = await anonClient.auth.getUser(authToken)
    if (userError || !userData.user) {
      return NextResponse.json({ error: 'Nevažeća sesija.' }, { status: 401 })
    }

    const supabase = getServerSupabaseClient()
    if (!supabase) {
      return NextResponse.json({ error: 'Server nije konfigurisan.' }, { status: 500 })
    }

    const owned = await resolveOwnedSalon(supabase, userData.user, 'id')
    if (!owned.ok) {
      return NextResponse.json({ error: owned.error }, { status: owned.status })
    }
    const salonId = owned.salon.id

    const { data: terminRow, error: terminErr } = await supabase
      .from('termini')
      .select('id, salon_id, client_id, ime_klijenta, telefon_klijenta')
      .eq('id', terminId)
      .maybeSingle()

    if (terminErr) {
      console.error('[no-show] termin lookup error:', terminErr.message)
      return NextResponse.json({ error: 'Greška pri provjeri termina.' }, { status: 500 })
    }
    if (!terminRow || terminRow.salon_id !== salonId) {
      return NextResponse.json({ error: 'Termin nije pronađen ili ne pripada vašem salonu.' }, { status: 404 })
    }

    const { data, error } = await supabase.rpc('mark_appointment_no_show', {
      p_termin_id: terminId,
    })

    if (error) {
      const missingFn =
        /mark_appointment_no_show|function .* does not exist|Could not find the function/i.test(error.message)
      if (!missingFn) {
        console.error('[no-show] RPC error:', error.message)
        return NextResponse.json({ error: 'Označavanje nedolaska nije uspjelo.' }, { status: 500 })
      }

      // Fallback ako nova migracija još nije primijenjena u bazi
      await supabase.from('termini').update({ status: 'nije_dosao' }).eq('id', terminId).eq('salon_id', salonId)

      let authUserId: string | null = null
      let ime = terminRow.ime_klijenta as string | null
      let telefon = (terminRow.telefon_klijenta as string | null) || ''

      if (terminRow.client_id) {
        const { data: sc } = await supabase
          .from('salon_clients')
          .select('auth_user_id, ime, telefon')
          .eq('id', terminRow.client_id)
          .maybeSingle()
        if (sc) {
          authUserId = sc.auth_user_id ?? null
          ime = sc.ime ?? ime
          telefon = sc.telefon ?? telefon
        }
      }

      if (telefon) {
        const { computeNextStrikeDates, normalizePhone } = await import('@/lib/blacklist')
        const normTel = normalizePhone(telefon)
        const orFilters: string[] = []
        if (authUserId) orFilters.push(`auth_user_id.eq.${authUserId}`)
        if (normTel) orFilters.push(`telefon_norm.eq.${normTel}`)

        let existingRows: Array<Record<string, unknown>> | null = null
        if (orFilters.length > 0) {
          const { data: normRows, error: normErr } = await supabase
            .from('kupci_crna_lista')
            .select('*')
            .or(orFilters.join(','))
            .order('created_at', { ascending: false })
            .limit(20)
          if (!normErr && normRows) {
            existingRows = normRows as Array<Record<string, unknown>>
          }
        }
        if (!existingRows) {
          const { data: fallbackRows } = await supabase
            .from('kupci_crna_lista')
            .select('*')
            .order('created_at', { ascending: false })
            .limit(200)
          existingRows = (fallbackRows || []) as Array<Record<string, unknown>>
        }

        const existing = existingRows.find(
          (r) =>
            (authUserId && r.auth_user_id === authUserId) ||
            (normTel && normalizePhone(String(r.telefon || '')) === normTel),
        )

        const prevCount = existing ? Number(existing.broj_prekrsaja ?? 1) : 0
        const strike = computeNextStrikeDates(prevCount)

        if (existing) {
          await supabase
            .from('kupci_crna_lista')
            .update({
              auth_user_id: existing.auth_user_id ?? authUserId,
              telefon,
              ime,
              razlog: 'nije_dosao',
              minuta_pre_otkazivanja: 0,
              salon_id: salonId,
              termin_id: terminId,
              nivo: strike.nivo,
              broj_prekrsaja: strike.broj_prekrsaja,
              blocked_until: strike.blocked_until,
              aktivan: true,
              created_at: new Date().toISOString(),
            })
            .eq('id', String(existing.id))
        } else {
          await supabase.from('kupci_crna_lista').insert({
            auth_user_id: authUserId,
            telefon,
            ime,
            razlog: 'nije_dosao',
            minuta_pre_otkazivanja: 0,
            salon_id: salonId,
            termin_id: terminId,
            nivo: strike.nivo,
            broj_prekrsaja: strike.broj_prekrsaja,
            blocked_until: strike.blocked_until,
            aktivan: true,
          })
        }

        const levelMsg =
          strike.nivo === 1
            ? 'Kupac je označen kao da se nije pojavio i dobio je blokadu 1. nivoa (7 dana).'
            : strike.nivo === 2
              ? 'Kupac je označen kao da se nije pojavio i dobio je blokadu 2. nivoa (1 mjesec).'
              : 'Kupac je označen kao da se nije pojavio i dobio je blokadu 3. nivoa (trajna blokada).'

        return NextResponse.json({
          success: true,
          nivo: strike.nivo,
          blocked_until: strike.blocked_until,
          message: levelMsg,
        })
      }

      return NextResponse.json({
        success: true,
        message: 'Termin je označen kao nedolazak.',
      })
    }

    const payload = data as {
      ok?: boolean
      error?: string
      message?: string
      nivo?: number
      broj_prekrsaja?: number
      blocked_until?: string | null
    } | null
    if (payload?.ok === false) {
      return NextResponse.json({ error: payload.error || 'Akcija nije uspjela.' }, { status: 400 })
    }

    return NextResponse.json({
      success: true,
      nivo: payload?.nivo,
      broj_prekrsaja: payload?.broj_prekrsaja,
      blocked_until: payload?.blocked_until,
      message: payload?.message || 'Kupac je označen kao da se nije pojavio i dodat je na crnu listu.',
    })
  } catch (error) {
    console.error('[no-show] unexpected error:', error instanceof Error ? error.message : error)
    return NextResponse.json({ error: 'Greška servera.' }, { status: 500 })
  }
}
