import { NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { getPublicSupabaseEnv } from '@/lib/env-supabase'
import { getServerSupabaseClient } from '@/lib/server-supabase'
import { rateLimitByIpDistributed } from '@/lib/rate-limit'
import { getBearerToken, resolveOwnedSalon } from '@/lib/salon-auth'
import { isUuid } from '@/lib/validation'

type RouteCtx = { params: Promise<{ id: string }> }

export async function DELETE(request: Request, context: RouteCtx) {
  try {
    const rl = await rateLimitByIpDistributed(request, 'salon-slike-delete', { maxRequests: 30, windowMs: 60_000 })
    if (!rl.ok) {
      return NextResponse.json({ error: 'Previše zahtjeva.' }, { status: 429 })
    }

    const slikaId = (await context.params).id?.trim() || ''
    if (!slikaId || !isUuid(slikaId)) {
      return NextResponse.json({ error: 'Nevažeći ID slike.' }, { status: 400 })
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

    const { data: slika, error: findErr } = await supabase
      .from('salon_slike')
      .select('id, salon_id')
      .eq('id', slikaId)
      .maybeSingle()

    if (findErr) {
      console.error('[salon-slike] find error:', findErr.message)
      return NextResponse.json({ error: 'Greška pri pronalaženju slike.' }, { status: 500 })
    }

    if (!slika) {
      return NextResponse.json({ error: 'Slika nije pronađena.' }, { status: 404 })
    }

    const owned = await resolveOwnedSalon(supabase, userData.user, 'id', slika.salon_id)
    if (!owned.ok) {
      return NextResponse.json(
        { error: 'Samo vlasnik salona može brisati slike.' },
        { status: 403 },
      )
    }

    const { error: delErr } = await supabase.from('salon_slike').delete().eq('id', slikaId)

    if (delErr) {
      console.error('[salon-slike] delete error:', delErr.message)
      return NextResponse.json({ error: 'Brisanje slike nije uspjelo.' }, { status: 500 })
    }

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('[salon-slike] unexpected error:', error instanceof Error ? error.message : error)
    return NextResponse.json({ error: 'Greška servera.' }, { status: 500 })
  }
}
