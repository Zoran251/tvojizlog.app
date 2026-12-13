import { notFound, redirect } from 'next/navigation'
import { resolvePublicSalonSummary } from '@/lib/public-salon-bundle'

export const dynamic = 'force-dynamic'

export default async function DirectSalonSlugRedirect({
  params,
}: {
  params: Promise<{ slug: string }>
}) {
  const { slug } = await params
  const salon = await resolvePublicSalonSummary(slug)
  if (!salon) {
    notFound()
  }

  redirect(`/salon/${encodeURIComponent(salon.slug)}`)
}
