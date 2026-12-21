import { MetadataRoute } from 'next'
import { getServerSupabaseClient, hasServiceRoleKey } from '@/lib/server-supabase'
import { buildSalonCanonicalPath, CANONICAL_SITE_URL } from '@/lib/public-site-url'
import { SALON_CATEGORIES } from '@/lib/salon-categories'
import { BLOG_POSTS } from '@/lib/blog-posts'

export const dynamic = 'force-dynamic'

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = CANONICAL_SITE_URL

  const categoryEntries: MetadataRoute.Sitemap = SALON_CATEGORIES.map((cat) => ({
    url: `${baseUrl}/${cat.id}`,
    lastModified: new Date(),
    changeFrequency: 'daily',
    priority: 0.9,
  }))

  const staticEntries: MetadataRoute.Sitemap = [
    {
      url: `${baseUrl}`,
      lastModified: new Date(),
      changeFrequency: 'daily',
      priority: 1.0,
    },
    {
      url: `${baseUrl}/blog`,
      lastModified: new Date(),
      changeFrequency: 'weekly',
      priority: 0.9,
    },
    {
      url: `${baseUrl}/demo`,
      lastModified: new Date(),
      changeFrequency: 'weekly',
      priority: 0.8,
    },
    {
      url: `${baseUrl}/anketa`,
      lastModified: new Date(),
      changeFrequency: 'monthly',
      priority: 0.6,
    },
    {
      url: `${baseUrl}/registracija`,
      lastModified: new Date(),
      changeFrequency: 'monthly',
      priority: 0.7,
    },
    {
      url: `${baseUrl}/login`,
      lastModified: new Date(),
      changeFrequency: 'monthly',
      priority: 0.5,
    },
    ...categoryEntries,
  ]

  const blogEntries: MetadataRoute.Sitemap = BLOG_POSTS.map((post) => ({
    url: `${baseUrl}/blog/${post.slug}`,
    lastModified: new Date(post.updatedAt),
    changeFrequency: 'monthly',
    priority: 0.85,
  }))

  const salonEntries: MetadataRoute.Sitemap = []

  if (hasServiceRoleKey()) {
    const srv = getServerSupabaseClient()
    if (srv) {
      let rows: Array<{
        slug?: string | null
        kategorija?: string | null
        tip?: string | null
        naziv?: string | null
        updated_at?: string | null
      }> = []

      const primary = await srv
        .from('saloni')
        .select('slug, kategorija, tip, naziv, updated_at, aktivan')
        .eq('aktivan', true)
        .order('updated_at', { ascending: false })

      if (!primary.error && primary.data) {
        rows = primary.data
      } else {
        const legacy = await srv
          .from('saloni')
          .select('slug, tip, naziv, updated_at, aktivan')
          .eq('aktivan', true)
          .order('updated_at', { ascending: false })
        if (legacy.data) rows = legacy.data
      }

      for (const s of rows) {
        if (s.slug) {
          const canonPath = buildSalonCanonicalPath(s)
          salonEntries.push({
            url: `${baseUrl}${canonPath}`,
            lastModified: s.updated_at ? new Date(s.updated_at) : new Date(),
            changeFrequency: 'weekly',
            priority: 0.8,
          })
        }
      }
    }
  }

  return [...staticEntries, ...blogEntries, ...salonEntries]
}
