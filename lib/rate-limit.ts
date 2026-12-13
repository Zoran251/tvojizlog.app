import { getServerSupabaseClient } from '@/lib/server-supabase'

const hits = new Map<string, { count: number; resetAt: number }>()

const CLEANUP_INTERVAL = 60_000
const MAX_LOCAL_KEYS = 5_000
let lastCleanup = Date.now()

function cleanup() {
  const now = Date.now()
  if (now - lastCleanup >= CLEANUP_INTERVAL) {
    lastCleanup = now
    for (const [key, entry] of hits) {
      if (entry.resetAt <= now) hits.delete(key)
    }
  }
  if (hits.size > MAX_LOCAL_KEYS) {
    const excess = hits.size - MAX_LOCAL_KEYS
    let removed = 0
    for (const key of hits.keys()) {
      hits.delete(key)
      removed += 1
      if (removed >= excess) break
    }
  }
}

export function extractClientIp(request: Request): string {
  const realIp = request.headers.get('x-real-ip')?.trim()
  if (realIp && realIp.length <= 64) return realIp

  const vercelFwd = request.headers.get('x-vercel-forwarded-for')?.trim()
  if (vercelFwd) {
    const first = vercelFwd.split(',')[0]?.trim()
    if (first && first.length <= 64) return first
  }

  const forwarded = request.headers.get('x-forwarded-for')
  if (forwarded) {
    const first = forwarded.split(',')[0]?.trim()
    if (first && first.length <= 64) return first
  }

  return 'unknown'
}

export function rateLimit(
  key: string,
  { maxRequests = 10, windowMs = 60_000 } = {},
): { ok: boolean; remaining: number } {
  cleanup()
  const now = Date.now()
  const entry = hits.get(key)

  if (!entry || entry.resetAt <= now) {
    hits.set(key, { count: 1, resetAt: now + windowMs })
    return { ok: true, remaining: Math.max(0, maxRequests - 1) }
  }

  entry.count += 1
  if (entry.count > maxRequests) {
    return { ok: false, remaining: 0 }
  }
  return { ok: true, remaining: Math.max(0, maxRequests - entry.count) }
}

export function rateLimitByIp(
  request: Request,
  endpoint: string,
  opts?: { maxRequests?: number; windowMs?: number },
): { ok: boolean; remaining: number } {
  const ip = extractClientIp(request)
  return rateLimit(`${endpoint}:${ip}`, opts)
}

/**
 * Distribuirani rate limit preko Supabase RPC `check_rate_limit` (dijeljeno između serverless instanci),
 * sa bounded in-memory fallbackom ako migracija još nije primijenjena.
 */
export async function rateLimitByIpDistributed(
  request: Request,
  endpoint: string,
  opts: { maxRequests?: number; windowMs?: number; suffix?: string } = {},
): Promise<{ ok: boolean; remaining: number }> {
  const maxRequests = opts.maxRequests ?? 10
  const windowMs = opts.windowMs ?? 60_000
  const ip = extractClientIp(request)
  const key = opts.suffix ? `${endpoint}:${ip}:${opts.suffix}` : `${endpoint}:${ip}`

  try {
    const db = getServerSupabaseClient()
    if (db) {
      const { data, error } = await db.rpc('check_rate_limit', {
        p_key: key,
        p_max_requests: maxRequests,
        p_window_ms: windowMs,
      })

      if (!error && data && typeof data === 'object') {
        const res = data as { ok?: unknown; remaining?: unknown }
        if (typeof res.ok === 'boolean') {
          return {
            ok: res.ok,
            remaining: typeof res.remaining === 'number' ? res.remaining : 0,
          }
        }
      }
    }
  } catch {
    // Fallback na lokalni rate limiter ispod
  }

  return rateLimit(key, { maxRequests, windowMs })
}
