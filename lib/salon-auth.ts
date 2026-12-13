import type { SupabaseClient, User } from '@supabase/supabase-js'
import { isCustomerMetadata } from '@/lib/user-role'

export const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

export function isValidUuid(value: unknown): value is string {
  return typeof value === 'string' && UUID_RE.test(value.trim())
}

export function getBearerToken(request: Request): string | null {
  const auth = request.headers.get('Authorization')
  if (!auth?.startsWith('Bearer ')) return null
  return auth.slice(7).trim() || null
}

/**
 * Pronalazi salon čiji je vlasnik dati autentifikovani korisnik.
 * Provjerava `id === user.id`, a zatim fallback po verifikovanom emailu vlasnika.
 */
export async function resolveOwnedSalon<T extends Record<string, unknown> = Record<string, unknown>>(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  db: SupabaseClient<any, any, any>,
  user: User,
  selectFields = 'id, naziv, email, auto_confirm, radno_od, radno_do, radni_dani_od, radni_dani_do, subota_od, subota_do, nedelja_od, nedelja_do, nedelja_zatvoreno',
  requestedSalonId?: string | null,
): Promise<
  | { ok: true; salon: T & { id: string } }
  | { ok: false; status: number; error: string }
> {
  if (isCustomerMetadata(user)) {
    return { ok: false, status: 403, error: 'Pristup je dozvoljen samo vlasnicima salona.' }
  }

  if (requestedSalonId && !isValidUuid(requestedSalonId)) {
    return { ok: false, status: 400, error: 'Neispravan identifikator salona.' }
  }

  const { data: byId } = await db
    .from('saloni')
    .select(selectFields)
    .eq('id', user.id)
    .maybeSingle()

  if (byId && typeof (byId as unknown as { id?: unknown }).id === 'string') {
    const salon = byId as unknown as T & { id: string }
    if (requestedSalonId && salon.id !== requestedSalonId.trim()) {
      return { ok: false, status: 403, error: 'Nemate dozvolu za izabrani salon.' }
    }
    return { ok: true, salon }
  }

  const email = user.email?.trim().toLowerCase()
  if (email) {
    const { data: byEmail } = await db
      .from('saloni')
      .select(selectFields)
      .ilike('email', email)
      .limit(1)
      .maybeSingle()

    if (byEmail && typeof (byEmail as unknown as { id?: unknown }).id === 'string') {
      const salon = byEmail as unknown as T & { id: string }
      if (requestedSalonId && salon.id !== requestedSalonId.trim()) {
        return { ok: false, status: 403, error: 'Nemate dozvolu za izabrani salon.' }
      }
      return { ok: true, salon }
    }
  }

  return { ok: false, status: 403, error: 'Salon nije pronađen za vaš nalog.' }
}
