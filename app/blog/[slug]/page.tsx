import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { headers } from 'next/headers'
import { ArrowLeft, ArrowRight } from 'lucide-react'
import { BLOG_POSTS, getBlogPostBySlug } from '@/lib/blog-posts'
import { CANONICAL_SITE_URL } from '@/lib/public-site-url'
import { BrandLogo } from '@/components/brand-logo'
import { CookieSettingsTrigger } from '@/components/cookie-settings-trigger'

export function generateStaticParams() {
  return BLOG_POSTS.map((post) => ({ slug: post.slug }))
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>
}): Promise<Metadata> {
  const { slug } = await params
  const post = getBlogPostBySlug(slug)
  if (!post) {
    return {
      title: 'Članak nije pronađen | Tvoj Izlog',
      robots: { index: false, follow: false },
    }
  }

  const canonicalUrl = `${CANONICAL_SITE_URL}/blog/${post.slug}`
  const imageUrl = `${CANONICAL_SITE_URL}${post.coverImage}`

  return {
    title: post.metaTitle,
    description: post.metaDescription,
    keywords: post.keywords,
    alternates: {
      canonical: canonicalUrl,
    },
    openGraph: {
      type: 'article',
      url: canonicalUrl,
      title: post.metaTitle,
      description: post.metaDescription,
      siteName: 'Tvoj Izlog',
      publishedTime: post.publishedAt,
      modifiedTime: post.updatedAt,
      authors: [post.authorName],
      tags: post.keywords,
      images: [
        {
          url: imageUrl,
          width: 1280,
          height: 720,
          alt: post.coverAlt,
        },
      ],
    },
    twitter: {
      card: 'summary_large_image',
      title: post.metaTitle,
      description: post.metaDescription,
      images: [imageUrl],
    },
    robots: {
      index: true,
      follow: true,
    },
  }
}

export default async function BlogArticlePage({
  params,
}: {
  params: Promise<{ slug: string }>
}) {
  const { slug } = await params
  const post = getBlogPostBySlug(slug)
  if (!post) notFound()

  const headersList = await headers()
  const nonce = headersList.get('x-nonce') ?? undefined

  const canonicalUrl = `${CANONICAL_SITE_URL}/blog/${post.slug}`
  const imageUrl = `${CANONICAL_SITE_URL}${post.coverImage}`

  const relatedArticles = BLOG_POSTS.filter((p) => p.slug !== post.slug).slice(0, 3)

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const graphNodes: any[] = [
    {
      '@type': 'BlogPosting',
      '@id': `${canonicalUrl}#article`,
      mainEntityOfPage: {
        '@type': 'WebPage',
        '@id': canonicalUrl,
      },
      headline: post.title,
      description: post.metaDescription,
      articleSection: post.category,
      keywords: post.keywords.join(', '),
      inLanguage: 'sr',
      datePublished: post.publishedAt,
      dateModified: post.updatedAt,
      image: [imageUrl],
      author: {
        '@type': 'Organization',
        name: post.authorName,
        url: CANONICAL_SITE_URL,
      },
      publisher: {
        '@type': 'Organization',
        name: 'Tvoj Izlog',
        url: CANONICAL_SITE_URL,
      },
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
        {
          '@type': 'ListItem',
          position: 3,
          name: post.title,
          item: canonicalUrl,
        },
      ],
    },
  ]

  if (post.faqs.length > 0) {
    graphNodes.push({
      '@type': 'FAQPage',
      mainEntity: post.faqs.map((faq) => ({
        '@type': 'Question',
        name: faq.question,
        acceptedAnswer: {
          '@type': 'Answer',
          text: faq.answer,
        },
      })),
    })
  }

  if (post.howToSteps && post.howToSteps.length > 0) {
    graphNodes.push({
      '@type': 'HowTo',
      name: post.title,
      description: post.brziOdgovor,
      step: post.howToSteps.map((s, idx) => ({
        '@type': 'HowToStep',
        position: idx + 1,
        name: s.name,
        text: s.text,
      })),
    })
  }

  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': graphNodes,
  }

  return (
    <div className="min-h-screen bg-[#0a0a0a] text-[#f5f0e8] flex flex-col">
      <script
        type="application/ld+json"
        nonce={nonce}
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c'),
        }}
      />

      {/* Top Bar Contract: 3 zones */}
      <header className="border-b border-white/10 bg-[#0a0a0a]/95 backdrop-blur-md sticky top-0 z-40">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-4 flex items-center justify-between gap-6">
          <Link href="/" className="whitespace-nowrap shrink-0">
            <BrandLogo variant="nav" />
          </Link>

          <nav aria-label="Glavna navigacija" className="hidden md:flex items-center gap-6 text-sm text-[#f5f0e8]/70">
            <Link href="/" className="hover:text-[#d4af37] transition-colors whitespace-nowrap shrink-0">
              Početna
            </Link>
            <Link href="/blog" className="text-[#d4af37] font-medium whitespace-nowrap shrink-0">
              Blog
            </Link>
            <Link href="/demo" className="hover:text-[#d4af37] transition-colors whitespace-nowrap shrink-0">
              Demo
            </Link>
            <Link href="/login" className="hover:text-[#d4af37] transition-colors whitespace-nowrap shrink-0">
              Prijava
            </Link>
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <Link
              href="/registracija"
              className="px-4 py-2 rounded-lg bg-[#d4af37] text-[#0a0a0a] font-semibold text-xs sm:text-sm hover:bg-[#e5c158] transition-colors whitespace-nowrap shrink-0"
            >
              Počni besplatno
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-4xl w-full mx-auto px-4 sm:px-6 py-10 md:py-14">
        {/* Breadcrumb */}
        <nav aria-label="Putanja stranice" className="flex items-center flex-wrap gap-2 text-xs text-[#f5f0e8]/60 mb-6">
          <Link href="/" className="hover:text-[#d4af37] transition-colors">
            Početna
          </Link>
          <span aria-hidden="true">/</span>
          <Link href="/blog" className="hover:text-[#d4af37] transition-colors">
            Blog
          </Link>
          <span aria-hidden="true">/</span>
          <span className="text-[#d4af37]">{post.category}</span>
        </nav>

        <article itemScope itemType="https://schema.org/BlogPosting">
          <header className="mb-8">
            <div className="flex items-center flex-wrap gap-2 text-xs text-[#f5f0e8]/60 mb-3">
              <span className="text-[#d4af37] font-medium">{post.category}</span>
              <span aria-hidden="true">·</span>
              <time dateTime={post.publishedAt} itemProp="datePublished">
                {post.publishedLabel}
              </time>
              <span aria-hidden="true">·</span>
              <span>{post.readingTime}</span>
              <span aria-hidden="true">·</span>
              <span itemProp="author">{post.authorName}</span>
            </div>

            <h1
              itemProp="headline"
              className="text-3xl sm:text-4xl md:text-[42px] font-bold leading-tight text-[#f5f0e8] mb-6"
              style={{ fontFamily: 'Georgia, serif', textWrap: 'balance' }}
            >
              {post.title}
            </h1>

            <div className="aspect-[16/9] w-full rounded-2xl overflow-hidden border border-white/10 bg-[#141414]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={post.coverImage}
                alt={post.coverAlt}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
          </header>

          {/* AEO Direct Answer Box */}
          <section
            aria-label="Brzi odgovor"
            className="bg-[#141414] border border-[#d4af37]/30 rounded-2xl p-6 sm:p-7 mb-8"
          >
            <div className="text-xs uppercase tracking-widest text-[#d4af37] font-semibold mb-2">
              Brzi odgovor
            </div>
            <p className="text-base sm:text-lg text-[#f5f0e8] leading-relaxed" itemProp="description">
              {post.brziOdgovor}
            </p>
          </section>

          {/* Key Takeaways */}
          <section
            aria-label="Ključne činjenice"
            className="bg-[#111111] border border-white/10 rounded-2xl p-6 mb-10"
          >
            <h2 className="text-sm uppercase tracking-wider text-[#d4af37] font-semibold mb-3">
              Ključne činjenice
            </h2>
            <ul className="space-y-2.5 text-sm sm:text-base text-[#f5f0e8]/85 leading-relaxed list-disc pl-5">
              {post.kljucneCinjenice.map((fact) => (
                <li key={fact}>{fact}</li>
              ))}
            </ul>
          </section>

          {/* Body Sections */}
          <div className="space-y-10 text-[#f5f0e8]/85 leading-relaxed text-base sm:text-[17px]" itemProp="articleBody">
            {post.sections.map((section) => (
              <section key={section.heading} className="space-y-4">
                <h2
                  className="text-2xl font-bold text-[#f5f0e8] pt-2"
                  style={{ fontFamily: 'Georgia, serif' }}
                >
                  {section.heading}
                </h2>
                {section.paragraphs.map((p, idx) => (
                  <p key={idx}>{p}</p>
                ))}
                {section.bullets && section.bullets.length > 0 && (
                  <ul className="space-y-2 list-disc pl-5 text-[#f5f0e8]/80">
                    {section.bullets.map((b) => (
                      <li key={b}>{b}</li>
                    ))}
                  </ul>
                )}
                {section.table && (
                  <div className="overflow-x-auto rounded-xl border border-white/10 bg-[#141414] my-4">
                    <table className="w-full text-left border-collapse text-sm">
                      <thead>
                        <tr className="border-b border-white/10 text-[#d4af37]">
                          {section.table.headers.map((h) => (
                            <th key={h} className="py-3.5 px-4 font-semibold">
                              {h}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/10 tabular-nums">
                        {section.table.rows.map((row, rIdx) => (
                          <tr key={rIdx} className="hover:bg-white/[0.02]">
                            {row.map((cell, cIdx) => (
                              <td
                                key={cIdx}
                                className={`py-3.5 px-4 ${
                                  cIdx === 0 ? 'font-medium text-[#f5f0e8]' : 'text-[#f5f0e8]/75'
                                }`}
                              >
                                {cell}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            ))}

            {/* HowTo Steps if present */}
            {post.howToSteps && post.howToSteps.length > 0 && (
              <section className="space-y-4 pt-2">
                <h2
                  className="text-2xl font-bold text-[#f5f0e8]"
                  style={{ fontFamily: 'Georgia, serif' }}
                >
                  Koraci za primjenu u praksi
                </h2>
                <ol className="space-y-3">
                  {post.howToSteps.map((step, index) => (
                    <li
                      key={step.name}
                      className="bg-[#141414] border border-white/10 rounded-xl p-5"
                    >
                      <div className="text-xs font-semibold text-[#d4af37] mb-1 tabular-nums">
                        {String(index + 1).padStart(2, '0')}. {step.name}
                      </div>
                      <p className="text-sm sm:text-base text-[#f5f0e8]/80">{step.text}</p>
                    </li>
                  ))}
                </ol>
              </section>
            )}
          </div>

          {/* Article FAQ Section matching FAQPage Schema */}
          {post.faqs.length > 0 && (
            <section className="mt-12 pt-10 border-t border-white/10">
              <h2
                className="text-2xl font-bold text-[#f5f0e8] mb-5"
                style={{ fontFamily: 'Georgia, serif' }}
              >
                Česta pitanja
              </h2>
              <div className="space-y-3">
                {post.faqs.map((faq) => (
                  <details
                    key={faq.question}
                    className="group bg-[#141414] border border-white/10 rounded-xl p-5 open:border-[#d4af37]/35"
                  >
                    <summary className="cursor-pointer font-semibold text-[#f5f0e8] list-none flex items-center justify-between gap-4">
                      <span>{faq.question}</span>
                      <span className="text-[#d4af37] text-lg shrink-0 group-open:rotate-45 transition-transform">
                        +
                      </span>
                    </summary>
                    <p className="mt-3 text-sm sm:text-base text-[#f5f0e8]/75 leading-relaxed">
                      {faq.answer}
                    </p>
                  </details>
                ))}
              </div>
            </section>
          )}

          {/* Contextual CTA & Internal Links */}
          <section className="mt-12 bg-[#141414] border border-[#d4af37]/30 rounded-2xl p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
            <div>
              <h2
                className="text-xl font-bold text-[#f5f0e8] mb-1.5"
                style={{ fontFamily: 'Georgia, serif' }}
              >
                Isprobajte Tvoj Izlog za svoj posao
              </h2>
              <p className="text-sm text-[#f5f0e8]/70">
                Testirajte demo panel ili otvorite javni izlog besplatno na 14 dana.
              </p>
              <div className="flex flex-wrap items-center gap-4 mt-4 text-xs text-[#d4af37]">
                {post.relatedLinks.map((lnk) => (
                  <Link key={lnk.href} href={lnk.href} className="hover:underline">
                    {lnk.label} →
                  </Link>
                ))}
              </div>
            </div>
            <div className="flex items-center gap-3 shrink-0">
              <Link
                href="/demo"
                className="px-4 py-2.5 rounded-xl border border-[#d4af37]/40 text-[#f5f0e8] text-sm font-medium hover:border-[#d4af37] transition-colors whitespace-nowrap shrink-0"
              >
                Otvori demo
              </Link>
              <Link
                href="/registracija"
                className="px-4 py-2.5 rounded-xl bg-[#d4af37] text-[#0a0a0a] text-sm font-semibold hover:bg-[#e5c158] transition-colors whitespace-nowrap shrink-0"
              >
                Kreiraj izlog
              </Link>
            </div>
          </section>
        </article>

        {/* Related Blog Posts */}
        {relatedArticles.length > 0 && (
          <section className="mt-14 pt-10 border-t border-white/10">
            <div className="flex items-center justify-between mb-6 gap-4">
              <h2
                className="text-xl sm:text-2xl font-bold text-[#f5f0e8]"
                style={{ fontFamily: 'Georgia, serif' }}
              >
                Još iz Tvoj Izlog bloga
              </h2>
              <Link
                href="/blog"
                className="inline-flex items-center gap-1.5 text-sm text-[#d4af37] hover:underline whitespace-nowrap shrink-0"
              >
                <ArrowLeft className="w-4 h-4" aria-hidden="true" /> Svi članci
              </Link>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {relatedArticles.map((rel) => (
                <Link
                  key={rel.slug}
                  href={`/blog/${rel.slug}`}
                  className="bg-[#141414] border border-white/10 rounded-xl p-5 hover:border-[#d4af37]/45 transition-colors flex flex-col justify-between gap-3"
                >
                  <div>
                    <div className="text-xs text-[#d4af37] mb-2">
                      {rel.category} · {rel.readingTime}
                    </div>
                    <h3 className="text-base font-semibold text-[#f5f0e8] leading-snug">
                      {rel.title}
                    </h3>
                  </div>
                  <span className="text-xs text-[#f5f0e8]/75 inline-flex items-center gap-1">
                    Pročitaj <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </span>
                </Link>
              ))}
            </div>
          </section>
        )}
      </main>

      <footer className="border-t border-white/10 py-8 px-4 sm:px-6 text-sm text-[#f5f0e8]/55">
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
          <BrandLogo variant="compact" />
          <div className="flex items-center flex-wrap gap-4">
            <Link href="/" className="hover:text-[#d4af37] transition-colors">Početna</Link>
            <span aria-hidden="true">·</span>
            <Link href="/blog" className="hover:text-[#d4af37] transition-colors">Blog</Link>
            <span aria-hidden="true">·</span>
            <Link href="/terms" className="hover:text-[#d4af37] transition-colors">Uslovi korištenja</Link>
            <span aria-hidden="true">·</span>
            <Link href="/privacy" className="hover:text-[#d4af37] transition-colors">Privatnost</Link>
            <span aria-hidden="true">·</span>
            <CookieSettingsTrigger />
          </div>
        </div>
      </footer>
    </div>
  )
}
