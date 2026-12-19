import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'
import { getPublicSupabaseEnv } from '@/lib/env-supabase'

function getSupabaseOrigins(): { httpOrigin: string; wsOrigin: string } {
  const { url } = getPublicSupabaseEnv()
  try {
    const parsed = new URL(url)
    const wsProtocol = parsed.protocol === 'http:' ? 'ws:' : 'wss:'
    return {
      httpOrigin: parsed.origin,
      wsOrigin: `${wsProtocol}//${parsed.host}`,
    }
  } catch {
    return {
      httpOrigin: 'https://*.supabase.co',
      wsOrigin: 'wss://*.supabase.co',
    }
  }
}

function buildCspHeader(nonce: string, allowPreviewIframe: boolean): string {
  const isProd = process.env.NODE_ENV === 'production'
  const { httpOrigin, wsOrigin } = getSupabaseOrigins()
  const scriptSrc = isProd
    ? `script-src 'nonce-${nonce}' 'strict-dynamic'`
    : `script-src 'nonce-${nonce}' 'strict-dynamic' 'unsafe-eval'`
  const frameAncestors = allowPreviewIframe
    ? "frame-ancestors 'self' https://aistudio.google.com https://*.google.com"
    : "frame-ancestors 'none'"

  const directives = [
    "default-src 'self'",
    scriptSrc,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: https:",
    "font-src 'self' https://fonts.gstatic.com https://fonts.googleapis.com",
    `connect-src 'self' ${httpOrigin} ${wsOrigin} https://www.google-analytics.com https://*.google-analytics.com https://analytics.google.com https://*.analytics.google.com https://www.googletagmanager.com`,
    "frame-src 'self' https://www.google.com https://maps.google.com",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    frameAncestors,
  ]
  return directives.join('; ')
}

export function proxy(request: NextRequest) {
  const hostHeader = request.headers.get('host') || ''
  const hostname = hostHeader.split(':')[0].toLowerCase()
  if (hostname === 'tvojizlog.app' || (hostname.endsWith('.vercel.app') && hostname.includes('tvojizlog'))) {
    const url = request.nextUrl.clone()
    url.protocol = 'https:'
    url.hostname = 'www.tvojizlog.app'
    return NextResponse.redirect(url, 301)
  }

  const isPreviewHost =
    process.env.NODE_ENV !== 'production' || hostname.endsWith('.run.app')
  const nonce = Buffer.from(crypto.randomUUID()).toString('base64')
  const cspHeader = buildCspHeader(nonce, isPreviewHost)

  const requestHeaders = new Headers(request.headers)
  requestHeaders.set('x-nonce', nonce)

  const response = NextResponse.next({
    request: { headers: requestHeaders },
  })

  if (process.env.NODE_ENV === 'production') {
    response.headers.set('Content-Security-Policy', cspHeader)
  } else {
    response.headers.set('Content-Security-Policy-Report-Only', cspHeader)
  }
  if (!isPreviewHost) {
    response.headers.set('X-Frame-Options', 'DENY')
  }

  return response
}

export const config = {
  matcher: [
    { source: '/((?!_next/static|_next/image|favicon.ico|llms\\.txt|llms-full\\.txt|robots\\.txt|sitemap\\.xml|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)' },
  ],
}
