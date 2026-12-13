import { NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { z } from 'zod'
import { getPublicSupabaseEnv } from '@/lib/env-supabase'
import { getServerSupabaseClient } from '@/lib/server-supabase'
import { rateLimitByIpDistributed } from '@/lib/rate-limit'
import { getBearerToken, resolveOwnedSalon } from '@/lib/salon-auth'
import { isUuid, UUID_REGEX } from '@/lib/validation'

export const dynamic = 'force-dynamic'

const createReviewSchema = z.object({
  salon_id: z.string().trim().regex(UUID_REGEX, 'Neispravan salon_id.'),
  ocjena: z.coerce.number().int().min(1, 'Ocjena mora biti od 1 do 5.').max(5, 'Ocjena mora biti od 1 do 5.'),
  komentar: z.string().trim().max(1500, 'Komentar može imati najviše 1500 znakova.').nullable().optional(),
})

export async function GET(request: Request) {
  const rl = await rateLimitByIpDistributed(request, 'recenzije-get', { maxRequests: 60, windowMs: 60_000 })
  if (!rl.ok) {
    return NextResponse.json({ error: 'Previše zahtjeva.' }, { status: 429 })
  }

  const supabase = getServerSupabaseClient()
  if (!supabase) {
    return NextResponse.json({ error: 'Server nije konfigurisan.' }, { status: 500 })
  }

  const { searchParams } = new URL(request.url)
  const salon_id = searchParams.get('salon_id')?.trim() || ''

  if (!salon_id || !isUuid(salon_id)) {
    return NextResponse.json({ error: 'Neispravan salon_id.' }, { status: 400 })
  }

  const { data, error } = await supabase
    .from('recenzije')
    .select('*, salon_clients(ime)')
    .eq('salon_id', salon_id)
    .order('created_at', { ascending: false })
    .limit(200)

  if (error) {
    console.error('[recenzije] GET error:', error.message)
    return NextResponse.json({ error: 'Učitavanje recenzija nije uspjelo.' }, { status: 500 })
  }

  return NextResponse.json({ recenzije: data || [] })
}

export async function POST(request: Request) {
  try {
    const rl = await rateLimitByIpDistributed(request, 'recenzije-post', { maxRequests: 15, windowMs: 60_000 })
    if (!rl.ok) {
      return NextResponse.json({ error: 'Previše zahtjeva.' }, { status: 429 })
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
    const parsed = createReviewSchema.safeParse(rawBody)
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Nedostaju obavezni podaci.' },
        { status: 400 },
      )
    }

    const { salon_id, ocjena, komentar } = parsed.data

    const supabase = getServerSupabaseClient()
    if (!supabase) {
      return NextResponse.json({ error: 'Server nije konfigurisan.' }, { status: 500 })
    }

    // Spriječi vlasnika salona da sam sebi piše recenzije ako nije klijent
    const ownSalonCheck = await resolveOwnedSalon(supabase, userData.user, 'id', salon_id)
    if (ownSalonCheck.ok && ownSalonCheck.salon.id === salon_id) {
      return NextResponse.json({ error: 'Vlasnik salona ne može ostaviti recenziju za svoj salon.' }, { status: 403 })
    }

    const { data: clientRecord, error: clientErr } = await supabase
      .from('salon_clients')
      .select('id')
      .eq('salon_id', salon_id)
      .eq('auth_user_id', userData.user.id)
      .maybeSingle()

    if (clientErr) {
      console.error('[recenzije] client lookup error:', clientErr.message)
      return NextResponse.json({ error: 'Greška pri provjeri korisnika.' }, { status: 500 })
    }

    if (!clientRecord) {
      return NextResponse.json(
        { error: 'Morate biti povezani sa salonom da biste ostavili recenziju.' },
        { status: 403 },
      )
    }

    const { data, error } = await supabase
      .from('recenzije')
      .upsert(
        {
          salon_id,
          client_id: clientRecord.id,
          ocjena,
          komentar: komentar || '',
        },
        { onConflict: 'client_id, salon_id' },
      )
      .select()
      .maybeSingle()

    if (error) {
      console.error('[recenzije] upsert error:', error.message)
      return NextResponse.json({ error: 'Slanje recenzije nije uspjelo.' }, { status: 500 })
    }

    return NextResponse.json({ recenzija: data })
  } catch (error) {
    console.error('[recenzije] unexpected error:', error instanceof Error ? error.message : error)
    return NextResponse.json({ error: 'Greška servera.' }, { status: 500 })
  }
}
