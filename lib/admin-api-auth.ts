import { createClient, type User } from '@supabase/supabase-js'
import { getPublicSupabaseEnv } from '@/lib/env-supabase'
import { verifyPlatformAdminInDatabase } from '@/lib/platform-admin'
import { getBearerToken } from '@/lib/salon-auth'

export { getBearerToken }

function getAnonClient(token?: string) {
  const { url, anonKey, ok } = getPublicSupabaseEnv()
  if (!ok) return null
  return createClient(url, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
    ...(token
      ? {
          global: {
            headers: {
              Authorization: `Bearer ${token}`,
            },
          },
        }
      : {}),
  })
}

export async function inspectPlatformAdminSession(token: string): Promise<
  | {
      ok: true
      user: User
      isAdmin: boolean
      mfaEnrolled: boolean
      mfaRequired: boolean
      aal: string
    }
  | { ok: false; status: number; error: string }
> {
  const anon = getAnonClient()
  if (!anon) {
    return { ok: false, status: 500, error: 'Servis autentifikacije nije konfigurisan.' }
  }

  const { data, error } = await anon.auth.getUser(token)
  if (error || !data.user) {
    return { ok: false, status: 401, error: 'Nevažeća sesija.' }
  }

  const user = data.user
  const userClient = getAnonClient(token)
  const isAdmin = await verifyPlatformAdminInDatabase(user, userClient)
  if (!isAdmin) {
    return {
      ok: true,
      user,
      isAdmin: false,
      mfaEnrolled: false,
      mfaRequired: false,
      aal: 'aal1',
    }
  }

  let mfaEnrolled = false
  let aal = 'aal1'

  if (userClient) {
    try {
      const [{ data: aalData }, { data: factorsData }] = await Promise.all([
        userClient.auth.mfa.getAuthenticatorAssuranceLevel(),
        userClient.auth.mfa.listFactors(),
      ])
      if (aalData?.currentLevel) {
        aal = aalData.currentLevel
      }
      const verifiedTotp = (factorsData?.totp || []).some((f) => f.status === 'verified')
      mfaEnrolled = verifiedTotp
    } catch {
      // Fallback ako MFA API nije dostupan
    }
  }

  const enforceEnvMfa = process.env.REQUIRE_ADMIN_MFA?.trim().toLowerCase() === 'true'
  const mfaRequired = (enforceEnvMfa || mfaEnrolled) && aal !== 'aal2'

  return {
    ok: true,
    user,
    isAdmin: true,
    mfaEnrolled,
    mfaRequired,
    aal,
  }
}

export async function verifyPlatformAdmin(request: Request): Promise<
  | { ok: true; user: User; aal: string; mfaEnrolled: boolean }
  | { ok: false; status: number; error: string; code?: string; mfa_enrolled?: boolean }
> {
  const token = getBearerToken(request)
  if (!token) {
    return { ok: false, status: 401, error: 'Nedostaje token autentifikacije.' }
  }

  const inspected = await inspectPlatformAdminSession(token)
  if (!inspected.ok) {
    return { ok: false, status: inspected.status, error: inspected.error }
  }

  if (!inspected.isAdmin) {
    return { ok: false, status: 403, error: 'Nemate administratorski pristup.' }
  }

  if (inspected.mfaRequired) {
    return {
      ok: false,
      status: 403,
      error: inspected.mfaEnrolled
        ? 'Potrebna je 2FA (TOTP) verifikacija za administratorski pristup.'
        : 'Administratorski pristup zahtijeva aktivaciju 2FA (TOTP) autentifikatora.',
      code: 'MFA_REQUIRED',
      mfa_enrolled: inspected.mfaEnrolled,
    }
  }

  return {
    ok: true,
    user: inspected.user,
    aal: inspected.aal,
    mfaEnrolled: inspected.mfaEnrolled,
  }
}
