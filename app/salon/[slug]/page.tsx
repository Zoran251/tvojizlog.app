import { permanentRedirect } from 'next/navigation'
import { resolvePublicSalonSummary } from '@/lib/public-salon-bundle'

export const dynamic = 'force-dynamic'

export default async function LegacySalonRouteRedirect({
  params,
}: {
  params: Promise<{ slug: string }>
}) {
  const { slug } = await params
  const cleanSlug = (slug || '').trim().toLowerCase()
  const resolved = cleanSlug ? await resolvePublicSalonSummary(cleanSlug) : null
  if (resolved?.canonicalPath) {
    permanentRedirect(resolved.canonicalPath)
  }
  permanentRedirect(`/${encodeURIComponent(cleanSlug)}`)
}