import { createClient } from '@supabase/supabase-js'
import { NextResponse } from 'next/server'
import { z } from 'zod'
import { getPublicSupabaseEnv } from '@/lib/env-supabase'
import { SUPABASE_PUBLIC_ENV_MISSING } from '@/lib/supabase-service-role-hint'
import { rateLimitByIpDistributed } from '@/lib/rate-limit'
import { getBearerToken } from '@/lib/salon-auth'
import { UUID_REGEX } from '@/lib/validation'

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

const linkSchema = z.object({
  salon_id: z.string().trim().regex(UUID_REGEX, 'Neispravan ID salona.'),
  ime: z.string().trim().min(1).max(120).optional(),
  telefon: z.string().trim().min(5, 'Unesite ispravan broj telefona.').max(32),
  email: z.string().trim().email('Neispravna email adresa.').max(200).optional().or(z.literal('')),
})

/**
 * Povezivanje kupca sa salonom preko RPC `link_salon_client` (Authorization: Bearer + RLS).
 */
export async function POST(request: Request) {
  try {
    const rl = await rateLimitByIpDistributed(request, 'clients-link', { maxRequests: 20, windowMs: 60_000 })
    if (!rl.ok) {
      return NextResponse.json({ error: 'Previše zahtjeva.' }, { status: 429 })
    }

    const { ok: envOk } = getPublicSupabaseEnv()
    if (!envOk) {
      return NextResponse.json({ error: SUPABASE_PUBLIC_ENV_MISSING }, { status: 500 })
    }

    const authToken = getBearerToken(request)
    if (!authToken) {
      return NextResponse.json({ error: 'Autentifikacija je obavezna.' }, { status: 401 })
    }

    const anonClient = getAnonClient()
    if (!anonClient) {
      return NextResponse.json({ error: SUPABASE_PUBLIC_ENV_MISSING }, { status: 500 })
    }

    const rawBody = await request.json().catch(() => null)
    const parsed = linkSchema.safeParse(rawBody)
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Nedostaju obavezni podaci.' },
        { status: 400 },
      )
    }

    const { data: authData, error: authError } = await anonClient.auth.getUser(authToken)
    if (authError || !authData.user) {
      return NextResponse.json({ error: 'Nevažeća sesija klijenta.' }, { status: 401 })
    }

    const { salon_id, ime, telefon, email } = parsed.data
    const imeValue = ime && ime.trim() ? ime.trim() : 'Klijent'
    const emailValue = email && email.trim() ? email.trim() : authData.user.email || ''

    const userClient = getUserClient(authToken)
    if (!userClient) {
      return NextResponse.json({ error: SUPABASE_PUBLIC_ENV_MISSING }, { status: 500 })
    }

    const { data: clientId, error: rpcError } = await userClient.rpc('link_salon_client', {
      p_salon_id: salon_id,
      p_telefon: telefon,
      p_ime: imeValue,
      p_email: emailValue,
    })

    if (rpcError) {
      const msg = rpcError.message || 'Povezivanje nije uspjelo.'
      const isConflict = /drugim nalogom/i.test(msg)
      console.error('[clients/link] RPC error:', msg)
      return NextResponse.json(
        {
          error: isConflict
            ? 'Ovaj broj telefona je već povezan sa drugim nalogom.'
            : 'Povezivanje kupca sa salonom nije uspjelo.',
        },
        { status: isConflict ? 409 : 400 },
      )
    }

    if (!clientId || typeof clientId !== 'string') {
      return NextResponse.json({ error: 'Neočekivan odgovor iz baze.' }, { status: 500 })
    }

    return NextResponse.json({ success: true, client_id: clientId })
  } catch (error) {
    console.error('[clients/link] POST error:', error instanceof Error ? error.message : error)
    return NextResponse.json({ error: 'Greška servera.' }, { status: 500 })
  }
}
