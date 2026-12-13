import { NextResponse } from 'next/server'
import { getBearerToken, inspectPlatformAdminSession } from '@/lib/admin-api-auth'
import { rateLimitByIpDistributed } from '@/lib/rate-limit'

export const dynamic = 'force-dynamic'

/**
 * GET /api/admin/me
 * Provjerava da li trenutni prijavljeni korisnik ima administratorska prava i status 2FA (MFA).
 */
export async function GET(request: Request) {
  const rl = await rateLimitByIpDistributed(request, 'admin-me', { maxRequests: 60, windowMs: 60_000 })
  if (!rl.ok) {
    return NextResponse.json({ error: 'Previše zahtjeva.' }, { status: 429 })
  }

  const token = getBearerToken(request)
  if (!token) {
    return NextResponse.json({ is_admin: false, mfa_required: false, mfa_enrolled: false, aal: 'aal1' })
  }

  const inspected = await inspectPlatformAdminSession(token)
  if (!inspected.ok) {
    return NextResponse.json({ error: inspected.error }, { status: inspected.status })
  }

  return NextResponse.json({
    is_admin: inspected.isAdmin,
    email: inspected.isAdmin ? inspected.user.email ?? null : null,
    mfa_required: inspected.mfaRequired,
    mfa_enrolled: inspected.mfaEnrolled,
    aal: inspected.aal,
  })
}
