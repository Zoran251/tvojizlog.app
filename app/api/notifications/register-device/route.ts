import { NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { z } from 'zod'
import { getPublicSupabaseEnv } from '@/lib/env-supabase'
import { getServerSupabaseClient, hasServiceRoleKey } from '@/lib/server-supabase'
import { rateLimitByIpDistributed } from '@/lib/rate-limit'
import { getBearerToken, resolveOwnedSalon } from '@/lib/salon-auth'
import { UUID_REGEX } from '@/lib/validation'
import { getAppRole } from '@/lib/user-role'

const registerDeviceSchema = z.object({
  endpoint: z
    .string()
    .trim()
    .url('Neispravan push endpoint.')
    .max(2048, 'Push endpoint je predugačak.')
    .refine((u) => u.startsWith('https://'), 'Push endpoint mora koristiti HTTPS.'),
  auth_key: z.string().trim().min(1, 'Nedostaje auth_key.').max(512),
  p256dh_key: z.string().trim().min(1, 'Nedostaje p256dh_key.').max(512),
  salon_id: z.string().trim().regex(UUID_REGEX, 'Neispravan salon_id.').nullable().optional().or(z.literal('')),
})

export async function POST(request: Request) {
  const rl = await rateLimitByIpDistributed(request, 'register-device', { maxRequests: 60, windowMs: 60_000 })
  if (!rl.ok) {
    return NextResponse.json({ error: 'Previše zahtjeva. Pokušajte za minut.' }, { status: 429 })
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
    const parsed = registerDeviceSchema.safeParse(rawBody)
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Neispravni podaci uređaja.' },
        { status: 400 },
      )
    }

    const { endpoint, auth_key: authKey, p256dh_key: p256dhKey, salon_id: requestedSalonId } = parsed.data

    const userClient = createClient(url, anonKey, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: { headers: { Authorization: `Bearer ${token}` } },
    })
    const db = hasServiceRoleKey() ? getServerSupabaseClient() || userClient : userClient

    let verifiedSalonId: string | null = null
    if (getAppRole(user) !== 'customer') {
      const owned = await resolveOwnedSalon(db, user, 'id', requestedSalonId || null)
      if (owned.ok) {
        verifiedSalonId = owned.salon.id
      }
    }

    const { data: existing } = await db
      .from('device_tokens')
      .select('id, user_id')
      .eq('endpoint', endpoint)
      .maybeSingle()

    if (existing) {
      const { error } = await db
        .from('device_tokens')
        .update({
          auth_key: authKey,
          p256dh_key: p256dhKey,
          user_id: user.id,
          salon_id: verifiedSalonId,
          platform: 'web',
          updated_at: new Date().toISOString(),
        })
        .eq('id', existing.id)

      if (error) {
        console.error('[register-device] update error:', error.message)
        return NextResponse.json({ error: 'Registracija uređaja nije uspjela.' }, { status: 400 })
      }
    } else {
      const { error } = await db.from('device_tokens').insert({
        user_id: user.id,
        token: null,
        endpoint,
        auth_key: authKey,
        p256dh_key: p256dhKey,
        platform: 'web',
        salon_id: verifiedSalonId,
      })

      if (error) {
        console.error('[register-device] insert error:', error.message)
        return NextResponse.json({ error: 'Registracija uređaja nije uspjela.' }, { status: 400 })
      }
    }

    return NextResponse.json({ success: true })
  } catch (e) {
    console.error('[register-device] unexpected error:', e instanceof Error ? e.message : e)
    return NextResponse.json({ error: 'Greška servera.' }, { status: 500 })
  }
}
