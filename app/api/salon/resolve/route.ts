import { NextRequest, NextResponse } from 'next/server'
import { resolvePublicSalonSummary } from '@/lib/public-salon-bundle'
import { rateLimitByIpDistributed } from '@/lib/rate-limit'

export const dynamic = 'force-dynamic'

export async function GET(request: NextRequest) {
  const rl = await rateLimitByIpDistributed(request, 'salon-resolve', {
    maxRequests: 90,
    windowMs: 60_000,
  })
  if (!rl.ok) {
    return NextResponse.json({ error: 'Previše zahtjeva.' }, { status: 429 })
  }

  const slug = request.nextUrl.searchParams.get('slug')?.trim() || ''
  if (!slug || slug.length > 160) {
    return NextResponse.json({ error: 'Nedostaje slug.' }, { status: 400 })
  }

  const salon = await resolvePublicSalonSummary(slug)
  if (!salon) {
    return NextResponse.json({ error: 'Salon nije pronađen.' }, { status: 404 })
  }

  return NextResponse.json(salon)
}
