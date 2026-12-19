'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import { Search, ArrowRight, BookOpen } from 'lucide-react'
import type { BlogCategory, BlogPost } from '@/lib/blog-posts'
import { BrandLogo } from '@/components/brand-logo'
import { CookieSettingsTrigger } from '@/components/cookie-settings-trigger'

function ArticleImage({ src, alt, title }: { src: string; alt: string; title: string }) {
  const [failed, setFailed] = useState(false)

  if (failed) {
    return (
      <div
        aria-label={alt}
        className="w-full h-full min-h-[200px] bg-gradient-to-br from-[#1b170b] via-[#121212] to-[#0a0a0a] flex flex-col items-center justify-center p-6 text-center border-b border-white/10"
      >
        <BookOpen className="w-8 h-8 text-[#d4af37]/70 mb-2" aria-hidden="true" />
        <span className="text-xs text-[#f5f0e8]/60 max-w-xs line-clamp-2">{title}</span>
      </div>
    )
  }

  return (
    /* eslint-disable-next-line @next/next/no-img-element */
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className="w-full h-full object-cover"
    />
  )
}

export default function BlogIndexClient({
  posts,
  categories,
  platformFaqs,
}: {
  posts: BlogPost[]
  categories: BlogCategory[]
  platformFaqs: Array<{ question: string; answer: string }>
}) {
  const [selectedCategory, setSelectedCategory] = useState<string>('sve')
  const [query, setQuery] = useState('')

  const filteredPosts = useMemo(() => {
    const q = query.trim().toLowerCase()
    return posts.filter((post) => {
      const matchesCat = selectedCategory === 'sve' || post.category === selectedCategory
      if (!matchesCat) return false
      if (!q) return true
      const haystack = [
        post.title,
        post.metaDescription,
        post.brziOdgovor,
        post.category,
        ...post.keywords,
      ]
        .join(' ')
        .toLowerCase()
      return haystack.includes(q)
    })
  }, [posts, selectedCategory, query])

  const leadPost = filteredPosts[0] ?? null
  const remainingPosts = filteredPosts.slice(1)

  return (
    <div className="min-h-screen bg-[#0a0a0a] text-[#f5f0e8] flex flex-col">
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

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-12 md:py-16">
        {/* Hero */}
        <section className="mb-10 pb-10 border-b border-white/10">
          <p className="text-xs tracking-widest uppercase text-[#d4af37] mb-3">
            Tvoj Izlog · Vodiči, SEO i AEO baza znanja
          </p>
          <h1
            className="text-3xl sm:text-4xl md:text-5xl font-bold tracking-tight text-[#f5f0e8] max-w-4xl mb-4"
            style={{ fontFamily: 'Georgia, serif', textWrap: 'balance' }}
          >
            Praktični vodiči za više termina, manje nedolazaka i bolju vidljivost na pretrazi
          </h1>
          <p className="text-base sm:text-lg text-[#f5f0e8]/70 max-w-3xl leading-relaxed">
            Konkretni savjeti i provjerene prakse za frizere, barbere, kozmetičke salone, grumere i veterinarske stanice. Svaki vodič sadrži direktan odgovor, poređenja i jasne korake za bržu primjenu.
          </p>

          {/* Search & Category Filter Controls */}
          <div className="mt-8 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div
              role="tablist"
              aria-label="Kategorije bloga"
              className="flex items-center gap-1.5 flex-wrap bg-[#141414] border border-white/10 rounded-xl p-1.5"
            >
              <button
                type="button"
                role="tab"
                aria-selected={selectedCategory === 'sve'}
                onClick={() => setSelectedCategory('sve')}
                className={`px-3.5 py-2 rounded-lg text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  selectedCategory === 'sve'
                    ? 'bg-[#d4af37] text-[#0a0a0a]'
                    : 'text-[#f5f0e8]/70 hover:text-[#f5f0e8]'
                }`}
              >
                Svi članci ({posts.length})
              </button>
              {categories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  role="tab"
                  aria-selected={selectedCategory === cat}
                  onClick={() => setSelectedCategory(cat)}
                  className={`px-3.5 py-2 rounded-lg text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    selectedCategory === cat
                      ? 'bg-[#d4af37] text-[#0a0a0a]'
                      : 'text-[#f5f0e8]/70 hover:text-[#f5f0e8]'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            <div className="relative w-full lg:w-80 shrink-0">
              <Search
                className="w-4 h-4 text-[#f5f0e8]/45 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Pretraži vodiče i pitanja..."
                aria-label="Pretraži blog članke"
                className="w-full bg-[#141414] border border-white/10 rounded-xl pl-10 pr-4 py-2.5 text-sm text-[#f5f0e8] placeholder:text-[#f5f0e8]/40 focus:border-[#d4af37] focus:outline-none"
              />
            </div>
          </div>
        </section>

        {/* Results */}
        {filteredPosts.length === 0 ? (
          <div className="bg-[#141414] border border-white/10 rounded-2xl p-10 text-center">
            <p className="text-base text-[#f5f0e8]/80 mb-4">
              Nema pronađenih članaka za zadatu pretragu.
            </p>
            <button
              type="button"
              onClick={() => {
                setSelectedCategory('sve')
                setQuery('')
              }}
              className="px-4 py-2 rounded-lg bg-[#d4af37] text-[#0a0a0a] text-sm font-semibold cursor-pointer"
            >
              Prikaži sve članke
            </button>
          </div>
        ) : (
          <div className="space-y-12">
            {/* Lead Editorial Article */}
            {leadPost && (
              <article className="bg-[#141414] border border-white/10 rounded-2xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch hover:border-[#d4af37]/40 transition-colors">
                <div className="lg:col-span-6 min-h-[240px] lg:min-h-[340px] overflow-hidden bg-[#101010]">
                  <ArticleImage
                    src={leadPost.coverImage}
                    alt={leadPost.coverAlt}
                    title={leadPost.title}
                  />
                </div>
                <div className="lg:col-span-6 p-6 sm:p-8 flex flex-col justify-between gap-6">
                  <div>
                    <div className="flex items-center flex-wrap gap-2 text-xs text-[#d4af37] mb-3">
                      <span>{leadPost.category}</span>
                      <span aria-hidden="true" className="text-[#f5f0e8]/30">·</span>
                      <time dateTime={leadPost.publishedAt} className="text-[#f5f0e8]/60">
                        {leadPost.publishedLabel}
                      </time>
                      <span aria-hidden="true" className="text-[#f5f0e8]/30">·</span>
                      <span className="text-[#f5f0e8]/60">{leadPost.readingTime}</span>
                    </div>

                    <h2
                      className="text-2xl sm:text-3xl font-bold text-[#f5f0e8] leading-snug mb-4"
                      style={{ fontFamily: 'Georgia, serif', textWrap: 'balance' }}
                    >
                      <Link
                        href={`/blog/${leadPost.slug}`}
                        className="hover:text-[#d4af37] transition-colors"
                      >
                        {leadPost.title}
                      </Link>
                    </h2>

                    <p className="text-sm sm:text-base text-[#f5f0e8]/75 leading-relaxed">
                      {leadPost.brziOdgovor}
                    </p>
                  </div>

                  <div className="pt-2">
                    <Link
                      href={`/blog/${leadPost.slug}`}
                      className="inline-flex items-center gap-2 text-sm font-semibold text-[#d4af37] hover:underline"
                    >
                      Pročitaj kompletan vodič
                      <ArrowRight className="w-4 h-4" aria-hidden="true" />
                    </Link>
                  </div>
                </div>
              </article>
            )}

            {/* Remaining Grid */}
            {remainingPosts.length > 0 && (
              <section aria-label="Svi vodiči">
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {remainingPosts.map((post) => (
                    <article
                      key={post.slug}
                      className="bg-[#141414] border border-white/10 rounded-2xl overflow-hidden flex flex-col justify-between hover:border-[#d4af37]/40 transition-colors"
                    >
                      <div>
                        <div className="aspect-[16/9] w-full overflow-hidden bg-[#101010]">
                          <ArticleImage
                            src={post.coverImage}
                            alt={post.coverAlt}
                            title={post.title}
                          />
                        </div>
                        <div className="p-6">
                          <div className="flex items-center flex-wrap gap-2 text-xs text-[#d4af37] mb-2.5">
                            <span>{post.category}</span>
                            <span aria-hidden="true" className="text-[#f5f0e8]/30">·</span>
                            <time dateTime={post.publishedAt} className="text-[#f5f0e8]/60">
                              {post.publishedLabel}
                            </time>
                            <span aria-hidden="true" className="text-[#f5f0e8]/30">·</span>
                            <span className="text-[#f5f0e8]/60">{post.readingTime}</span>
                          </div>

                          <h3 className="text-lg font-bold text-[#f5f0e8] leading-snug mb-3">
                            <Link
                              href={`/blog/${post.slug}`}
                              className="hover:text-[#d4af37] transition-colors"
                            >
                              {post.title}
                            </Link>
                          </h3>

                          <p className="text-sm text-[#f5f0e8]/65 leading-relaxed line-clamp-3">
                            {post.metaDescription}
                          </p>
                        </div>
                      </div>

                      <div className="px-6 pb-6 pt-2">
                        <Link
                          href={`/blog/${post.slug}`}
                          className="inline-flex items-center gap-1.5 text-sm font-medium text-[#d4af37] hover:underline"
                        >
                          Otvori vodič
                          <ArrowRight className="w-4 h-4" aria-hidden="true" />
                        </Link>
                      </div>
                    </article>
                  ))}
                </div>
              </section>
            )}
          </div>
        )}

        {/* Directory Hubs Internal Links for SEO */}
        <section className="mt-16 pt-12 border-t border-white/10">
          <div className="mb-6">
            <h2 className="text-xl sm:text-2xl font-bold text-[#f5f0e8]" style={{ fontFamily: 'Georgia, serif' }}>
              Istražite izloge po djelatnostima
            </h2>
            <p className="text-sm text-[#f5f0e8]/65 mt-1">
              Direktan pregled aktivnih partnera i specijalizovanih modula platforme Tvoj Izlog.
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              { href: '/frizeri', title: 'Frizeri i barberi', desc: 'Online termini, formule boja i evidencija lagera.' },
              { href: '/kozmetika', title: 'Kozmetika i spa', desc: 'Tretmani, smjene tima i verifikovane recenzije.' },
              { href: '/grumeri', title: 'Grumeri za ljubimce', desc: 'Kartoni ljubimaca, ponašanje i higijensko šišanje.' },
              { href: '/veterinari', title: 'Veterinarske stanice', desc: 'Kartoni pacijenata, nalazi posjeta i vakcinacije.' },
            ].map((hub) => (
              <Link
                key={hub.href}
                href={hub.href}
                className="bg-[#141414] border border-white/10 rounded-xl p-5 hover:border-[#d4af37]/50 transition-colors flex flex-col justify-between gap-3"
              >
                <div>
                  <h3 className="text-base font-semibold text-[#d4af37] mb-1">{hub.title}</h3>
                  <p className="text-xs text-[#f5f0e8]/65 leading-relaxed">{hub.desc}</p>
                </div>
                <span className="text-xs text-[#f5f0e8]/80 inline-flex items-center gap-1">
                  Otvori kategoriju <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </span>
              </Link>
            ))}
          </div>
        </section>

        {/* AEO FAQ Section */}
        <section className="mt-16 pt-12 border-t border-white/10">
          <h2
            className="text-2xl font-bold text-[#f5f0e8] mb-6"
            style={{ fontFamily: 'Georgia, serif' }}
          >
            Česta pitanja o SEO, AEO i digitalnom izlogu
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {platformFaqs.map((faq) => (
              <div
                key={faq.question}
                className="bg-[#141414] border border-white/10 rounded-xl p-6"
              >
                <h3 className="text-base font-semibold text-[#f5f0e8] mb-2">
                  {faq.question}
                </h3>
                <p className="text-sm text-[#f5f0e8]/70 leading-relaxed">
                  {faq.answer}
                </p>
              </div>
            ))}
          </div>
        </section>
      </main>

      <footer className="border-t border-white/10 py-8 px-4 sm:px-6 text-sm text-[#f5f0e8]/55">
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
          <BrandLogo variant="compact" />
          <div className="flex items-center flex-wrap gap-4">
            <Link href="/" className="hover:text-[#d4af37] transition-colors">Početna</Link>
            <span aria-hidden="true">·</span>
            <Link href="/demo" className="hover:text-[#d4af37] transition-colors">Demo</Link>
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
