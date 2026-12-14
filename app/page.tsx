import type { Metadata } from 'next'
import { headers } from 'next/headers'
import { CANONICAL_SITE_URL } from '@/lib/public-site-url'
import { HOW_TO_STEPS, LANDING_FAQS } from '@/lib/landing-seo-data'
import SalonProLanding from './landing/salon-pro-landing'

export const metadata: Metadata = {
  title: 'Tvoj Izlog — Online zakazivanje, QR izlog i CRM za salone i ambulante',
  description:
    'Svaki biznis zaslužuje da bude viđen. Napravi profesionalni digitalni izlog za 5 minuta: online zakazivanje 24/7, QR kod, podsjetnici 24h/1h i kartoni po struci.',
  alternates: {
    canonical: CANONICAL_SITE_URL,
  },
}

export default async function HomePage() {
  const headersList = await headers()
  const nonce = headersList.get('x-nonce') ?? undefined

  const homeJsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Organization',
        '@id': `${CANONICAL_SITE_URL}/#organization`,
        name: 'Tvoj Izlog',
        url: CANONICAL_SITE_URL,
        logo: `${CANONICAL_SITE_URL}/opengraph-image`,
        description:
          'Platforma za digitalni izlog, online zakazivanje termina putem QR koda, automatske podsjetnike i vođenje kartona za frizere, kozmetičke salone, grumere i veterinare.',
      },
      {
        '@type': 'WebSite',
        '@id': `${CANONICAL_SITE_URL}/#website`,
        url: CANONICAL_SITE_URL,
        name: 'Tvoj Izlog',
        description: 'Iz tvojih misli u tvoj izlog. Svaki biznis zaslužuje da bude viđen.',
        inLanguage: 'sr',
        publisher: {
          '@id': `${CANONICAL_SITE_URL}/#organization`,
        },
      },
      {
        '@type': 'SoftwareApplication',
        name: 'Tvoj Izlog',
        applicationCategory: 'BusinessApplication',
        operatingSystem: 'Web',
        url: CANONICAL_SITE_URL,
        description:
          'Platforma za online zakazivanje termina putem QR koda, automatske podsjetnike 24h/1h, kartone klijenata i ljubimaca, lager i analitiku.',
        featureList: [
          'QR javni izlog na vlastitom linku',
          'Online zakazivanje termina 24/7',
          'Automatski email i web push podsjetnici 24h i 1h ranije',
          'Formule boja za frizere i kartoni ljubimaca za grumere i veterinare',
          'Praćenje lagera i zaliha u realnom vremenu',
          'Lokalna crna lista po salonu uz sistem žalbi',
        ],
        offers: [
          {
            '@type': 'Offer',
            name: 'Mjesečna pretplata',
            price: '29.99',
            priceCurrency: 'EUR',
            availability: 'https://schema.org/InStock',
          },
          {
            '@type': 'Offer',
            name: 'Godišnja pretplata',
            price: '299.00',
            priceCurrency: 'EUR',
            availability: 'https://schema.org/InStock',
          },
        ],
      },
      {
        '@type': 'HowTo',
        name: 'Kako pokrenuti digitalni izlog i online zakazivanje za 5 minuta',
        description:
          'Četiri jednostavna koraka od registracije do prvih automatskih online rezervacija bez poziva.',
        totalTime: 'PT5M',
        step: HOW_TO_STEPS.map((item, idx) => ({
          '@type': 'HowToStep',
          position: idx + 1,
          name: item.name,
          text: item.text,
        })),
      },
      {
        '@type': 'FAQPage',
        mainEntity: LANDING_FAQS.map((item) => ({
          '@type': 'Question',
          name: item.q,
          acceptedAnswer: {
            '@type': 'Answer',
            text: item.a,
          },
        })),
      },
    ],
  }

  return (
    <>
      <script
        type="application/ld+json"
        nonce={nonce}
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(homeJsonLd).replace(/</g, '\\u003c'),
        }}
      />
      <SalonProLanding />
    </>
  )
}
