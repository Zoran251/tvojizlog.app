import { permanentRedirect } from 'next/navigation'

export const dynamic = 'force-dynamic'

export default async function LegacySalonRouteRedirect({
  params,
}: {
  params: Promise<{ slug: string }>
}) {
  const { slug } = await params
  const cleanSlug = (slug || '').trim().toLowerCase()
  permanentRedirect(`/${encodeURIComponent(cleanSlug)}`)
}