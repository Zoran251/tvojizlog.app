import { MetadataRoute } from 'next'
import { getServerSupabaseClient, hasServiceRoleKey } from '@/lib/server-supabase'
import { CANONICAL_SITE_URL } from '@/lib/public-site-url'
import { BLOG_POSTS } from '@/lib/blog-posts'

export const dynamic = 'force-dynamic'

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = CANONICAL_SITE_URL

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
    {
      url: `${baseUrl}/frizer`,
      lastModified: new Date(),
      changeFrequency: 'daily',
      priority: 0.9,
    },
    {
      url: `${baseUrl}/kozmetika`,
      lastModified: new Date(),
      changeFrequency: 'daily',
      priority: 0.9,
    },
    {
      url: `${baseUrl}/grumer`,
      lastModified: new Date(),
      changeFrequency: 'daily',
      priority: 0.9,
    },
    {
      url: `${baseUrl}/veterinar`,
      lastModified: new Date(),
      changeFrequency: 'daily',
      priority: 0.9,
    },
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
      const { data: salons } = await srv
        .from('saloni')
        .select('slug, updated_at, aktivan')
        .eq('aktivan', true)
        .order('updated_at', { ascending: false })

      if (salons) {
        for (const s of salons) {
          if (s.slug) {
            salonEntries.push({
              url: `${baseUrl}/${encodeURIComponent(s.slug)}`,
              lastModified: s.updated_at ? new Date(s.updated_at) : new Date(),
              changeFrequency: 'weekly',
              priority: 0.8,
            })
          }
        }
      }
    }
  }

  return [...staticEntries, ...blogEntries, ...salonEntries]
}
