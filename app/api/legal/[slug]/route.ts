import { NextResponse } from 'next/server'
import { getServerSupabaseClient } from '@/lib/server-supabase'
import { rateLimitByIpDistributed } from '@/lib/rate-limit'

export async function GET(
  request: Request,
  { params }: { params: Promise<{ slug: string }> },
) {
  const rl = await rateLimitByIpDistributed(request, 'legal-get', { maxRequests: 60, windowMs: 60_000 })
  if (!rl.ok) {
    return NextResponse.json({ error: 'Previše zahtjeva.' }, { status: 429 })
  }

  const admin = getServerSupabaseClient()
  if (!admin) {
    return NextResponse.json({ error: 'Servis trenutno nije dostupan.' }, { status: 500 })
  }

  const { slug } = await params

  if (!['terms', 'privacy'].includes(slug)) {
    return NextResponse.json({ error: 'Stranica ne postoji.' }, { status: 404 })
  }

  const { data, error } = await admin
    .from('legal_pages')
    .select('slug, title, content_html, version, updated_at')
    .eq('slug', slug)
    .maybeSingle()

  if (error) {
    console.error('[legal] query error:', error.message)
    return NextResponse.json({ error: 'Učitavanje stranice nije uspjelo.' }, { status: 400 })
  }

  if (!data) {
    return NextResponse.json({ error: 'Stranica ne postoji.' }, { status: 404 })
  }

  return NextResponse.json({ data })
}