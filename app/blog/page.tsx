import type { Metadata } from 'next'
import { headers } from 'next/headers'
import { BLOG_CATEGORIES, BLOG_POSTS } from '@/lib/blog-posts'
import { CANONICAL_SITE_URL } from '@/lib/public-site-url'
import BlogIndexClient from './blog-index-client'

export const metadata: Metadata = {
  title: 'Blog i Vodiči za Salone, Grumere i Veterinare | Tvoj Izlog',
  description:
    'Stručni vodiči za online zakazivanje putem QR koda, smanjenje nedolazaka, digitalne kartone ljubimaca, lokalni SEO i AEO optimizaciju na Balkanu.',
  alternates: {
    canonical: `${CANONICAL_SITE_URL}/blog`,
  },
  openGraph: {
    type: 'website',
    url: `${CANONICAL_SITE_URL}/blog`,
    title: 'Blog i Vodiči za Salone, Grumere i Veterinare | Tvoj Izlog',
    description:
      'Praktični vodiči za više termina, automatizaciju podsjetnika i lokalni SEO/AEO rast salona i ambulanti.',
    siteName: 'Tvoj Izlog',
    images: [
      {
        url: `${CANONICAL_SITE_URL}/assets/blog/blog_salon_booking.jpg`,
        width: 1280,
        height: 720,
        alt: 'Tvoj Izlog Blog',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Blog i Vodiči za Salone, Grumere i Veterinare | Tvoj Izlog',
    description:
      'Praktični vodiči za više termina, automatizaciju podsjetnika i lokalni SEO/AEO rast salona i ambulanti.',
    images: [`${CANONICAL_SITE_URL}/assets/blog/blog_salon_booking.jpg`],
  },
  robots: {
    index: true,
    follow: true,
  },
}

const PLATFORM_BLOG_FAQS = [
  {
    question: 'Šta je AEO optimizacija i kako pomaže mom salonu?',
    answer:
      'AEO (Answer Engine Optimization) strukturiše sadržaj tako da AI asistenti i Google pretraga odmah izvuku precizan odgovor o vašim uslugama, lokaciji i online zakazivanju. Svaki izlog i vodič na Tvoj Izlog platformi koristi čiste URL adrese i Schema.org podatke.',
  },
  {
    question: 'Koliko vremena treba za pokretanje javnog izloga?',
    answer:
      'Otvaranje naloga, izbor kratkog linka (www.tvojizlog.app/vas-salon), unos prvih usluga i generisanje QR koda traje oko 5 minuta, bez ikakvog tehničkog predznanja.',
  },
  {
    question: 'Da li blog pokriva i veterinarske stanice i grumere?',
    answer:
      'Da. Pored frizera, barbera i kozmetičkih salona, posebni vodiči i moduli obrađuju digitalne kartone kućnih ljubimaca, alergije, evidenciju posjeta i vakcinacije.',
  },
  {
    question: 'Mogu li prvo testirati sve sekcije prije registracije?',
    answer:
      'Da. Na stranici Demo možete jednim klikom prebacivati između profila Frizer & Barber, Kozmetika & Spa, Grumer i Veterinar i odmah testirati sve opcije.',
  },
]

export default async function BlogIndexPage() {
  const headersList = await headers()
  const nonce = headersList.get('x-nonce') ?? undefined

  const blogJsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'CollectionPage',
        '@id': `${CANONICAL_SITE_URL}/blog#webpage`,
        url: `${CANONICAL_SITE_URL}/blog`,
        name: 'Blog i Vodiči | Tvoj Izlog',
        description:
          'Vodiči za online zakazivanje, QR kodove, smanjenje nedolazaka, digitalne kartone ljubimaca, lokalni SEO i AEO optimizaciju.',
        inLanguage: 'sr',
        isPartOf: {
          '@type': 'WebSite',
          '@id': `${CANONICAL_SITE_URL}/#website`,
          name: 'Tvoj Izlog',
          url: CANONICAL_SITE_URL,
        },
      },
      {
        '@type': 'Blog',
        '@id': `${CANONICAL_SITE_URL}/blog#blog`,
        url: `${CANONICAL_SITE_URL}/blog`,
        name: 'Tvoj Izlog Blog',
        inLanguage: 'sr',
        publisher: {
          '@type': 'Organization',
          name: 'Tvoj Izlog',
          url: CANONICAL_SITE_URL,
        },
        blogPost: BLOG_POSTS.map((post) => ({
          '@type': 'BlogPosting',
          headline: post.title,
          description: post.metaDescription,
          url: `${CANONICAL_SITE_URL}/blog/${post.slug}`,
          datePublished: post.publishedAt,
          dateModified: post.updatedAt,
          image: `${CANONICAL_SITE_URL}${post.coverImage}`,
          author: {
            '@type': 'Organization',
            name: post.authorName,
          },
        })),
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          {
            '@type': 'ListItem',
            position: 1,
            name: 'Početna',
            item: CANONICAL_SITE_URL,
          },
          {
            '@type': 'ListItem',
            position: 2,
            name: 'Blog',
            item: `${CANONICAL_SITE_URL}/blog`,
          },
        ],
      },
      {
        '@type': 'FAQPage',
        mainEntity: PLATFORM_BLOG_FAQS.map((f) => ({
          '@type': 'Question',
          name: f.question,
          acceptedAnswer: {
            '@type': 'Answer',
            text: f.answer,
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
          __html: JSON.stringify(blogJsonLd).replace(/</g, '\\u003c'),
        }}
      />
      <BlogIndexClient
        posts={BLOG_POSTS}
        categories={BLOG_CATEGORIES}
        platformFaqs={PLATFORM_BLOG_FAQS}
      />
    </>
  )
}
