import { NextResponse } from 'next/server'
import { verifyPlatformAdmin } from '@/lib/admin-api-auth'
import { getServerSupabaseClient, hasServiceRoleKey } from '@/lib/server-supabase'
import { rateLimitByIpDistributed } from '@/lib/rate-limit'

export async function GET(request: Request) {
  const rl = await rateLimitByIpDistributed(request, 'admin-pretplate', { maxRequests: 60, windowMs: 60_000 })
  if (!rl.ok) return NextResponse.json({ error: 'Previše zahtjeva.' }, { status: 429 })

  const auth = await verifyPlatformAdmin(request)
  if (!auth.ok) {
    return NextResponse.json(
      {
        error: auth.error,
        ...(auth.code ? { code: auth.code } : {}),
        ...(typeof auth.mfa_enrolled === 'boolean' ? { mfa_enrolled: auth.mfa_enrolled } : {}),
      },
      { status: auth.status },
    )
  }
  if (!hasServiceRoleKey()) return NextResponse.json({ error: 'Server nije konfigurisan.' }, { status: 503 })

  const admin = getServerSupabaseClient()
  if (!admin) return NextResponse.json({ error: 'Servis nije dostupan.' }, { status: 500 })

  const { data, error } = await admin
    .from('salon_subscriptions')
    .select(`
      id,
      salon_id,
      plan_id,
      status,
      starts_at,
      expires_at,
      created_at,
      plan:plan_id (tip, naziv, cijena_eur, period),
      salon:salon_id (naziv, email, telefon, grad, slug)
    `)
    .order('created_at', { ascending: false })
    .limit(500)

  if (error) {
    console.error('[admin/pretplate] GET error:', error.message)
    return NextResponse.json({ error: 'Učitavanje pretplata nije uspjelo.' }, { status: 400 })
  }
  return NextResponse.json({ data: data || [] })
}
