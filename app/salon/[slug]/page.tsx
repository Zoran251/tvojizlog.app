import type { Metadata } from 'next'
import { getPublicSalonPageBundle } from '@/lib/public-salon-bundle'
import SalonLandingClient from './salon-landing-client'

export const dynamic = 'force-dynamic'

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>
}): Promise<Metadata> {
  const { slug } = await params
  const { salon } = await getPublicSalonPageBundle(slug)
  if (!salon) {
    return {
      title: 'Salon nije pronađen | Tvoj Izlog',
    }
  }
  const location = [salon.adresa, salon.grad].filter(Boolean).join(', ')
  return {
    title: `${salon.naziv} | Tvoj Izlog`,
    description:
      salon.opis?.trim() ||
      `Online zakazivanje termina za ${salon.naziv}${location ? ` (${location})` : ''}.`,
  }
}

export default async function SalonPage({
  params,
}: {
  params: Promise<{ slug: string }>
}) {
  const { slug } = await params
  const bundle = await getPublicSalonPageBundle(slug)

  return (
    <SalonLandingClient
      initialSlug={bundle.salon?.slug || slug}
      initialSalon={bundle.salon}
      initialUsluge={bundle.usluge}
      initialZaposleni={bundle.zaposleni}
      initialLojalnost={bundle.lojalnost}
      initialSlike={bundle.slike}
      initialRecenzije={bundle.recenzije}
    />
  )
}