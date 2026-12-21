import type { User } from '@supabase/supabase-js'

export const EXCLUSIVE_PLATFORM_ADMIN_EMAIL = 'info@tvojizlog.app'

/**
 * Provjera administratorskih prava isključivo na serveru.
 * Pristup admin panelu i /api/admin/* rutama dozvoljen je ISKLJUČIVO
 * verifikovanom Supabase Auth nalogu sa email adresom info@tvojizlog.app.
 */
export function isPlatformAdminUser(user: User | null | undefined): boolean {
  if (!user) return false

  const email = user.email?.trim().toLowerCase()
  if (!email || email !== EXCLUSIVE_PLATFORM_ADMIN_EMAIL) {
    return false
  }

  const emailVerified = Boolean(user.email_confirmed_at || user.confirmed_at)
  if (!emailVerified) {
    return false
  }

  return true
}
