import { MetadataRoute } from 'next'
import { CANONICAL_SITE_URL } from '@/lib/public-site-url'

const PUBLIC_ALLOW = [
  '/',
  '/blog',
  '/frizeri',
  '/kozmetika',
  '/grumeri',
  '/veterinari',
  '/demo',
  '/anketa',
  '/privacy',
  '/terms',
  '/llms.txt',
  '/llms-full.txt',
  '/api/og/salon/',
  '/api/salon/logo/',
]

const PRIVATE_DISALLOW = ['/dashboard', '/api', '/kupac', '/auth', '/admin', '/salon/']

const AI_CRAWLERS = [
  'GPTBot',
  'OAI-SearchBot',
  'ChatGPT-User',
  'ClaudeBot',
  'Claude-Web',
  'anthropic-ai',
  'PerplexityBot',
  'Perplexity-User',
  'Google-Extended',
  'Applebot-Extended',
  'cohere-ai',
]

export default function robots(): MetadataRoute.Robots {
  const baseUrl = CANONICAL_SITE_URL

  return {
    rules: [
      {
        userAgent: '*',
        allow: PUBLIC_ALLOW,
        disallow: PRIVATE_DISALLOW,
      },
      {
        userAgent: AI_CRAWLERS,
        allow: PUBLIC_ALLOW,
        disallow: PRIVATE_DISALLOW,
      },
    ],
    host: baseUrl,
    sitemap: `${baseUrl}/sitemap.xml`,
  }
}
