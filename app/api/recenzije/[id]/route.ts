import { NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { z } from 'zod'
import { getPublicSupabaseEnv } from '@/lib/env-supabase'
import { getServerSupabaseClient } from '@/lib/server-supabase'
import { rateLimitByIpDistributed } from '@/lib/rate-limit'
import { getBearerToken, resolveOwnedSalon } from '@/lib/salon-auth'
import { isUuid } from '@/lib/validation'

type RouteCtx = { params: Promise<{ id: string }> }

const patchReviewSchema = z.object({
  odgovor: z.string().trim().min(1, 'Nedostaje tekst odgovora.').max(1500, 'Odgovor je predugačak.'),
})

export async function DELETE(request: Request, context: RouteCtx) {
  try {
    const rl = await rateLimitByIpDistributed(request, 'recenzije-delete', { maxRequests: 30, windowMs: 60_000 })
    if (!rl.ok) {
      return NextResponse.json({ error: 'Previše zahtjeva.' }, { status: 429 })
    }

    const recenzijaId = (await context.params).id?.trim() || ''
    if (!recenzijaId || !isUuid(recenzijaId)) {
      return NextResponse.json({ error: 'Nevažeći ID recenzije.' }, { status: 400 })
    }

    const { url, anonKey, ok: envOk } = getPublicSupabaseEnv()
    if (!envOk) {
      return NextResponse.json({ error: 'Server nije konfigurisan.' }, { status: 500 })
    }

    const authToken = getBearerToken(request)
    if (!authToken) {
      return NextResponse.json({ error: 'Autentifikacija je obavezna.' }, { status: 401 })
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

    const { data: recenzija, error: findErr } = await supabase
      .from('recenzije')
      .select('id, salon_id, client_id')
      .eq('id', recenzijaId)
      .maybeSingle()

    if (findErr) {
      console.error('[recenzije] find error:', findErr.message)
      return NextResponse.json({ error: 'Greška pri pronalaženju recenzije.' }, { status: 500 })
    }

    if (!recenzija) {
      return NextResponse.json({ error: 'Recenzija nije pronađena.' }, { status: 404 })
    }

    const uid = userData.user.id

    const { data: clientRecord } = await supabase
      .from('salon_clients')
      .select('id')
      .eq('id', recenzija.client_id)
      .eq('auth_user_id', uid)
      .maybeSingle()

    const isAuthor = !!clientRecord
    const owned = await resolveOwnedSalon(supabase, userData.user, 'id', recenzija.salon_id)
    const isSalonOwner = owned.ok

    if (!isAuthor && !isSalonOwner) {
      return NextResponse.json(
        { error: 'Nemate dozvolu za brisanje ove recenzije.' },
        { status: 403 },
      )
    }

    const { error: delErr } = await supabase.from('recenzije').delete().eq('id', recenzijaId)

    if (delErr) {
      console.error('[recenzije] delete error:', delErr.message)
      return NextResponse.json({ error: 'Brisanje recenzije nije uspjelo.' }, { status: 500 })
    }

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('[recenzije] unexpected error:', error instanceof Error ? error.message : error)
    return NextResponse.json({ error: 'Greška servera.' }, { status: 500 })
  }
}

export async function PATCH(request: Request, context: RouteCtx) {
  try {
    const rl = await rateLimitByIpDistributed(request, 'recenzije-patch', { maxRequests: 30, windowMs: 60_000 })
    if (!rl.ok) {
      return NextResponse.json({ error: 'Previše zahtjeva.' }, { status: 429 })
    }

    const recenzijaId = (await context.params).id?.trim() || ''
    if (!recenzijaId || !isUuid(recenzijaId)) {
      return NextResponse.json({ error: 'Nevažeći ID recenzije.' }, { status: 400 })
    }

    const { url, anonKey, ok: envOk } = getPublicSupabaseEnv()
    if (!envOk) {
      return NextResponse.json({ error: 'Server nije konfigurisan.' }, { status: 500 })
    }

    const authToken = getBearerToken(request)
    if (!authToken) {
      return NextResponse.json({ error: 'Autentifikacija je obavezna.' }, { status: 401 })
    }

    const anonClient = createClient(url, anonKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    })
    const { data: userData, error: userError } = await anonClient.auth.getUser(authToken)
    if (userError || !userData.user) {
      return NextResponse.json({ error: 'Nevažeća sesija.' }, { status: 401 })
    }

    const rawBody = await request.json().catch(() => null)
    const parsed = patchReviewSchema.safeParse(rawBody)
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Nedostaje tekst odgovora.' },
        { status: 400 },
      )
    }

    const supabase = getServerSupabaseClient()
    if (!supabase) {
      return NextResponse.json({ error: 'Server nije konfigurisan.' }, { status: 500 })
    }

    const { data: recenzija, error: findErr } = await supabase
      .from('recenzije')
      .select('salon_id')
      .eq('id', recenzijaId)
      .maybeSingle()

    if (findErr) {
      console.error('[recenzije] find error:', findErr.message)
      return NextResponse.json({ error: 'Greška pri pronalaženju recenzije.' }, { status: 500 })
    }

    if (!recenzija) {
      return NextResponse.json({ error: 'Recenzija nije pronađena.' }, { status: 404 })
    }

    const owned = await resolveOwnedSalon(supabase, userData.user, 'id', recenzija.salon_id)
    if (!owned.ok) {
      return NextResponse.json(
        { error: 'Samo vlasnik salona može dodati odgovor na recenziju.' },
        { status: 403 },
      )
    }

    const { error: updErr } = await supabase
      .from('recenzije')
      .update({
        odgovor: parsed.data.odgovor,
        odgovor_created_at: new Date().toISOString(),
      })
      .eq('id', recenzijaId)

    if (updErr) {
      console.error('[recenzije] odgovor update error:', updErr.message)
      return NextResponse.json({ error: 'Dodavanje odgovora nije uspjelo.' }, { status: 500 })
    }

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('[recenzije] unexpected error:', error instanceof Error ? error.message : error)
    return NextResponse.json({ error: 'Greška servera.' }, { status: 500 })
  }
}
