import { MetadataRoute } from 'next'
import { CANONICAL_SITE_URL } from '@/lib/public-site-url'

export default function robots(): MetadataRoute.Robots {
  const baseUrl = CANONICAL_SITE_URL

  return {
    rules: {
      userAgent: '*',
      allow: [
        '/',
        '/blog',
        '/frizeri',
        '/kozmetika',
        '/grumeri',
        '/veterinari',
        '/api/og/salon/',
        '/api/salon/logo/',
      ],
      disallow: ['/dashboard', '/api', '/kupac', '/auth', '/admin', '/salon/'],
    },
    sitemap: `${baseUrl}/sitemap.xml`,
  }
}
