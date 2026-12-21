import type { SupabaseClient, User } from '@supabase/supabase-js'
import { getServerSupabaseClient } from '@/lib/server-supabase'

export const EXCLUSIVE_PLATFORM_ADMIN_EMAIL = 'zorandostica2@gmail.com'

function isMissingAdminTableError(error: { code?: string; message?: string } | null | undefined): boolean {
  if (!error) return false
  const code = (error.code || '').toUpperCase()
  const msg = (error.message || '').toLowerCase()
  return (
    code === '42P01' ||
    code === 'PGRST205' ||
    (msg.includes('relation') && msg.includes('admin') && msg.includes('does not exist')) ||
    (msg.includes('could not find the table') && msg.includes('admin'))
  )
}

/**
 * Provjera administratorskih prava isključivo na serveru.
 * Pristup admin panelu i /api/admin/* rutama dozvoljen je ISKLJUČIVO
 * verifikovanom Supabase Auth nalogu sa email adresom zorandostica2@gmail.com.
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

/**
 * Dodatna serverska provjera nad namjenskom Supabase tabelom `public.admin`.
 * - Uvijek prvo zahtijeva da je korisnik verifikovani `zorandostica2@gmail.com`.
 * - Ako tabela `public.admin` postoji, red mora postojati i imati `aktivan = true`.
 * - Ako migracija `2026-12-20_admin_table.sql` još nije primijenjena u bazi,
 *   vraća strogi fallback rezultat (`isPlatformAdminUser`).
 */
export async function verifyPlatformAdminInDatabase(
  user: User | null | undefined,
  userScopedClient?: SupabaseClient | null,
): Promise<boolean> {
  if (!isPlatformAdminUser(user)) {
    return false
  }

  const client = userScopedClient ?? getServerSupabaseClient()
  if (!client) {
    return true
  }

  try {
    const { data, error } = await client
      .from('admin')
      .select('id, email, aktivan')
      .eq('email', EXCLUSIVE_PLATFORM_ADMIN_EMAIL)
      .maybeSingle()

    if (error) {
      if (isMissingAdminTableError(error)) {
        return true
      }
      return false
    }

    if (!data) {
      return false
    }

    return (
      data.aktivan === true &&
      typeof data.email === 'string' &&
      data.email.trim().toLowerCase() === EXCLUSIVE_PLATFORM_ADMIN_EMAIL
    )
  } catch {
    return false
  }
}
