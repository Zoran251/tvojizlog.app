import { NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { z } from 'zod'
import { getPublicSupabaseEnv } from '@/lib/env-supabase'
import { getServerSupabaseClient } from '@/lib/server-supabase'
import { rateLimitByIpDistributed } from '@/lib/rate-limit'
import { getBearerToken, resolveOwnedSalon } from '@/lib/salon-auth'
import { isSafeImageUrl, isUuid, UUID_REGEX } from '@/lib/validation'

export const dynamic = 'force-dynamic'

const createSalonSlikaSchema = z.object({
  salon_id: z.string().trim().regex(UUID_REGEX, 'Neispravan ID salona.'),
  url: z
    .string()
    .trim()
    .min(5, 'URL slike je prekratak.')
    .refine((v) => isSafeImageUrl(v), 'Format slike nije podržan ili nije bezbjedan.'),
  opis: z.string().trim().max(300, 'Opis može imati najviše 300 znakova.').nullable().optional(),
  redoslijed: z.coerce.number().int().min(0).max(1000).optional(),
})

export async function GET(request: Request) {
  const rl = await rateLimitByIpDistributed(request, 'salon-slike-get', { maxRequests: 60, windowMs: 60_000 })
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
    return NextResponse.json({ error: 'Neispravan salon_id' }, { status: 400 })
  }

  const { data, error } = await supabase
    .from('salon_slike')
    .select('*')
    .eq('salon_id', salon_id)
    .order('redoslijed', { ascending: true })
    .order('created_at', { ascending: true })
    .limit(100)

  if (error) {
    console.error('[salon-slike] GET error:', error.message)
    return NextResponse.json({ error: 'Učitavanje slika nije uspjelo.' }, { status: 500 })
  }

  return NextResponse.json({ slike: data || [] })
}

export async function POST(request: Request) {
  try {
    const rl = await rateLimitByIpDistributed(request, 'salon-slike-post', { maxRequests: 25, windowMs: 60_000 })
    if (!rl.ok) {
      return NextResponse.json({ error: 'Previše zahtjeva.' }, { status: 429 })
    }

    const { url: supabaseUrl, anonKey, ok: envOk } = getPublicSupabaseEnv()
    if (!envOk) {
      return NextResponse.json({ error: 'Server nije konfigurisan.' }, { status: 500 })
    }

    const authToken = getBearerToken(request)
    if (!authToken) {
      return NextResponse.json({ error: 'Autentifikacija je obavezna.' }, { status: 401 })
    }

    const anonClient = createClient(supabaseUrl, anonKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    })
    const { data: userData, error: userError } = await anonClient.auth.getUser(authToken)
    if (userError || !userData.user) {
      return NextResponse.json({ error: 'Nevažeća sesija.' }, { status: 401 })
    }

    const rawBody = await request.json().catch(() => null)
    const parsed = createSalonSlikaSchema.safeParse(rawBody)
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Nedostaju obavezni podaci (salon_id, url).' },
        { status: 400 },
      )
    }

    const { salon_id, url: slikaUrl, opis, redoslijed } = parsed.data

    const supabase = getServerSupabaseClient()
    if (!supabase) {
      return NextResponse.json({ error: 'Server nije konfigurisan.' }, { status: 500 })
    }

    const owned = await resolveOwnedSalon(supabase, userData.user, 'id', salon_id)
    if (!owned.ok) {
      return NextResponse.json(
        { error: 'Samo vlasnik salona može dodavati slike.' },
        { status: 403 },
      )
    }

    const insertData: Record<string, unknown> = {
      salon_id,
      url: slikaUrl,
      opis: opis || '',
    }
    if (typeof redoslijed === 'number') {
      insertData.redoslijed = redoslijed
    }

    const { data, error } = await supabase.from('salon_slike').insert(insertData).select().single()

    if (error) {
      console.error('[salon-slike] insert error:', error.message)
      return NextResponse.json({ error: 'Dodavanje slike nije uspjelo.' }, { status: 500 })
    }

    return NextResponse.json({ slika: data })
  } catch (error) {
    console.error('[salon-slike] unexpected error:', error instanceof Error ? error.message : error)
    return NextResponse.json({ error: 'Greška servera.' }, { status: 500 })
  }
}
