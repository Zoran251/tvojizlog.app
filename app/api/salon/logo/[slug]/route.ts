import { NextResponse } from 'next/server'
import { getPublicSalonPageBundle } from '@/lib/public-salon-bundle'
import { buildFallbackMonogramPng, resolveNormalizedLogoPng } from '@/lib/salon-logo-image'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function GET(
  _req: Request,
  context: { params: Promise<{ slug: string }> },
) {
  const { slug } = await context.params
  const cleanSlug = decodeURIComponent(slug || '').trim().toLowerCase()
  if (!cleanSlug) {
    return new NextResponse('Not found', { status: 404 })
  }

  const bundle = await getPublicSalonPageBundle(cleanSlug)
  if (!bundle.salon) {
    return new NextResponse('Salon not found', { status: 404 })
  }

  const pngFromLogo = await resolveNormalizedLogoPng(bundle.salon.logo_url, 400)
  const pngBuffer =
    pngFromLogo ??
    (await buildFallbackMonogramPng(
      bundle.salon.naziv,
      bundle.salon.boja_primarna,
      bundle.salon.boja_sekundarna,
      400,
    ))

  return new NextResponse(new Uint8Array(pngBuffer), {
    status: 200,
    headers: {
      'Content-Type': 'image/png',
      'Cache-Control': 'public, max-age=3600, stale-while-revalidate=86400',
      'X-Robots-Tag': 'index, follow',
    },
  })
}
