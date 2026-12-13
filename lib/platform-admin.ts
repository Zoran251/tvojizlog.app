import type { User } from '@supabase/supabase-js'

function getConfiguredPlatformAdminEmails(): Set<string> {
  const raw = [
    process.env.PLATFORM_ADMIN_EMAILS || '',
    process.env.SALON_ADMIN_EMAIL || '',
  ]
    .join(',')
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean)

  return new Set(raw)
}

/**
 * Provjera administratorskih prava isključivo na serveru:
 * 1) `app_metadata.role === 'platform_admin'` u Supabase Auth-u (kriptografski potpisano u JWT-u, korisnik ne može sam izmijeniti), ili
 * 2) Email eksplicitno naveden u server env varijabli `PLATFORM_ADMIN_EMAILS` / `SALON_ADMIN_EMAIL`.
 */
export function isPlatformAdminUser(user: User | null | undefined): boolean {
  if (!user) return false

  const appMetaRole = user.app_metadata?.role
  if (typeof appMetaRole === 'string' && appMetaRole.trim().toLowerCase() === 'platform_admin') {
    return true
  }

  const email = user.email?.trim().toLowerCase()
  if (!email) return false

  const configured = getConfiguredPlatformAdminEmails()
  if (configured.size > 0) {
    return configured.has(email)
  }

  return false
}
