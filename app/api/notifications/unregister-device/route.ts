import { NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { z } from 'zod'
import { getPublicSupabaseEnv } from '@/lib/env-supabase'
import { rateLimitByIpDistributed } from '@/lib/rate-limit'
import { getBearerToken } from '@/lib/salon-auth'

const unregisterSchema = z.object({
  endpoint: z.string().trim().min(1, 'Nedostaje endpoint.').max(2048),
})

export async function POST(request: Request) {
  const rl = await rateLimitByIpDistributed(request, 'unregister-device', { maxRequests: 60, windowMs: 60_000 })
  if (!rl.ok) {
    return NextResponse.json({ error: 'Previše zahtjeva.' }, { status: 429 })
  }

  const { url, anonKey, ok } = getPublicSupabaseEnv()
  if (!ok) return NextResponse.json({ error: 'Server nije konfigurisan.' }, { status: 500 })

  const token = getBearerToken(request)
  if (!token) return NextResponse.json({ error: 'Nedostaje token.' }, { status: 401 })

  const anon = createClient(url, anonKey, { auth: { persistSession: false, autoRefreshToken: false } })
  const { data: { user }, error: userErr } = await anon.auth.getUser(token)
  if (userErr || !user) return NextResponse.json({ error: 'Nevažeća sesija.' }, { status: 401 })

  try {
    const rawBody = await request.json().catch(() => null)
    const parsed = unregisterSchema.safeParse(rawBody)
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Nedostaje endpoint.' },
        { status: 400 },
      )
    }

    const userClient = createClient(url, anonKey, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: { headers: { Authorization: `Bearer ${token}` } },
    })

    const { error } = await userClient
      .from('device_tokens')
      .delete()
      .eq('endpoint', parsed.data.endpoint)
      .eq('user_id', user.id)

    if (error) {
      console.error('[unregister-device] delete error:', error.message)
      return NextResponse.json({ error: 'Uklanjanje uređaja nije uspjelo.' }, { status: 400 })
    }

    return NextResponse.json({ success: true })
  } catch (e) {
    console.error('[unregister-device] unexpected error:', e instanceof Error ? e.message : e)
    return NextResponse.json({ error: 'Greška servera.' }, { status: 500 })
  }
}
