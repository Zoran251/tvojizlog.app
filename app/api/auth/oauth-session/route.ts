import { createClient } from '@supabase/supabase-js'
import { NextResponse } from 'next/server'
import { z } from 'zod'
import { getPublicSupabaseEnv } from '@/lib/env-supabase'
import { getServerSupabaseClient } from '@/lib/server-supabase'
import { rateLimitByIpDistributed } from '@/lib/rate-limit'
import { verifySameOrigin } from '@/lib/csrf-origin'
import { clearAuthCookies, setAuthCookies } from '@/lib/auth-cookies'
import { verifyPlatformAdminInDatabase } from '@/lib/platform-admin'
import { APP_ROLE_KEY, getAppRole } from '@/lib/user-role'
import {
  buildBlockedCustomerMessage,
  fetchLatestAppeal,
  resolveActiveBlacklistStatus,
  signAppealToken,
} from '@/lib/blacklist'

const oauthSessionSchema = z.object({
  access_token: z.string().min(10, 'Nedostaje access token.').max(8192),
  refresh_token: z.string().min(5, 'Nedostaje refresh token.').max(4096),
  expires_in: z.number().int().positive().max(60 * 60 * 24 * 7).optional(),
  intent: z.enum(['salon', 'customer', 'admin']),
})

export async function POST(request: Request) {
  try {
    if (!verifySameOrigin(request)) {
      return NextResponse.json({ error: 'Nedozvoljeno porijeklo zahtjeva.' }, { status: 403 })
    }

    const rl = await rateLimitByIpDistributed(request, 'auth-oauth-session', {
      maxRequests: 25,
      windowMs: 60_000,
    })
    if (!rl.ok) {
      return NextResponse.json({ error: 'Previše zahtjeva. Pokušajte ponovo za minut.' }, { status: 429 })
    }

    const rawBody = await request.json().catch(() => null)
    const parsed = oauthSessionSchema.safeParse(rawBody)
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Neispravan format OAuth sesije.' },
        { status: 400 },
      )
    }

    const { access_token: accessToken, refresh_token: refreshToken, expires_in: expiresIn, intent } = parsed.data
    const { url, anonKey, ok } = getPublicSupabaseEnv()
    if (!ok) {
      return NextResponse.json({ error: 'Servis autentifikacije nije konfigurisan.' }, { status: 500 })
    }

    const anonClient = createClient(url, anonKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    })

    const { data: userRes, error: userErr } = await anonClient.auth.getUser(accessToken)
    const user = userRes?.user
    if (userErr || !user) {
      return NextResponse.json({ error: 'Nevažeća Google sesija. Pokušajte ponovo.' }, { status: 401 })
    }

    const userClient = createClient(url, anonKey, {
      auth: { autoRefreshToken: false, persistSession: false },
      global: { headers: { Authorization: `Bearer ${accessToken}` } },
    })
    const srv = getServerSupabaseClient()
    const db = srv ?? userClient

    const isAdmin = await verifyPlatformAdminInDatabase(user, srv ?? userClient)

    if (intent === 'admin') {
      if (!isAdmin) {
        const deniedRes = NextResponse.json(
          { error: 'Pristup admin panelu je dozvoljen isključivo verifikovanom nalogu zorandostica2@gmail.com.' },
          { status: 403 },
        )
        clearAuthCookies(deniedRes)
        return deniedRes
      }

      const meta = (user.user_metadata || {}) as Record<string, unknown>
      const fullName =
        (typeof meta.full_name === 'string' && meta.full_name.trim()) ||
        (typeof meta.name === 'string' && meta.name.trim()) ||
        ''

      const adminResponse = NextResponse.json({
        ok: true,
        is_admin: true,
        has_salon: false,
        salon_slug: null,
        has_customer_profile: false,
        kupac_ime: null,
        kupac_telefon: null,
        role_conflict: null,
        user: {
          id: user.id,
          email: user.email ?? '',
          full_name: fullName,
        },
      })
      setAuthCookies(adminResponse, {
        access_token: accessToken,
        refresh_token: refreshToken,
        expires_in: expiresIn,
      })
      return adminResponse
    }

    // Provjera postojećeg salona
    let salonRow: { id: string; slug: string | null } | null = null
    const byId = await db.from('saloni').select('id, slug').eq('id', user.id).maybeSingle()
    if (byId.data) {
      salonRow = byId.data
    } else if (user.email) {
      const byEmail = await db.from('saloni').select('id, slug').eq('email', user.email).maybeSingle()
      if (byEmail.data) {
        salonRow = byEmail.data
      }
    }

    // Provjera postojećeg profila kupca
    const { data: kupacRow } = await db
      .from('kupac_nalozi')
      .select('id, ime, telefon')
      .eq('auth_user_id', user.id)
      .maybeSingle()

    const kupacTelefon = typeof kupacRow?.telefon === 'string' ? kupacRow.telefon.trim() : ''
    const hasCustomerProfile = kupacTelefon.length >= 5
    const currentRole = getAppRole(user)

    // Provjera crne liste kada je namjera kupac
    if (intent === 'customer') {
      if (srv) {
        const blStatus = await resolveActiveBlacklistStatus(srv, {
          authUserId: user.id,
          telefon: kupacTelefon || null,
        })
        if (blStatus.blocked) {
          const latestAppeal = await fetchLatestAppeal(srv, {
            blacklistId: blStatus.blacklist_id,
            authUserId: user.id,
            telefon: blStatus.telefon,
          })
          const appealToken = signAppealToken({
            uid: user.id,
            blacklist_id: blStatus.blacklist_id ?? null,
            telefon: blStatus.telefon || kupacTelefon || '',
            ime: blStatus.ime ?? (typeof kupacRow?.ime === 'string' ? kupacRow.ime : null),
            email: user.email || null,
            salon_id: blStatus.salon_id ?? null,
            nivo: blStatus.nivo ?? 1,
            razlog_blokade: blStatus.razlog ?? null,
          })
          const blockedRes = NextResponse.json(
            {
              error: buildBlockedCustomerMessage(blStatus),
              blacklist_status: blStatus,
              appeal_token: appealToken,
              latest_appeal: latestAppeal,
            },
            { status: 403 },
          )
          clearAuthCookies(blockedRes)
          return blockedRes
        }
      } else {
        const { data: blocked, error: rpcErr } = await userClient.rpc('je_auth_blokiran', {
          p_uid: user.id,
        })
        if (!rpcErr && blocked === true) {
          const blockedRes = NextResponse.json(
            {
              error:
                'Pristup je blokiran: vaš nalog je na crnoj listi. Ne možete se prijaviti kao kupac. Za pitanja kontaktirajte administratora.',
            },
            { status: 403 },
          )
          clearAuthCookies(blockedRes)
          return blockedRes
        }
      }

      if (currentRole === null && !salonRow) {
        await userClient.auth.updateUser({ data: { [APP_ROLE_KEY]: 'customer' } }).catch(() => null)
      }
    }

    const roleConflict: 'customer_account' | null = null
    if (intent === 'salon' && !salonRow && !isAdmin && currentRole === null) {
      await userClient.auth.updateUser({ data: { [APP_ROLE_KEY]: 'salon_owner' } }).catch(() => null)
    }

    const meta = (user.user_metadata || {}) as Record<string, unknown>
    const fullName =
      (typeof meta.full_name === 'string' && meta.full_name.trim()) ||
      (typeof meta.name === 'string' && meta.name.trim()) ||
      ''

    const response = NextResponse.json({
      ok: true,
      is_admin: isAdmin,
      has_salon: Boolean(salonRow),
      salon_slug: salonRow?.slug ?? null,
      has_customer_profile: hasCustomerProfile,
      kupac_ime: typeof kupacRow?.ime === 'string' ? kupacRow.ime : null,
      kupac_telefon: kupacTelefon || null,
      role_conflict: roleConflict,
      user: {
        id: user.id,
        email: user.email ?? '',
        full_name: fullName,
      },
    })

    setAuthCookies(response, {
      access_token: accessToken,
      refresh_token: refreshToken,
      expires_in: expiresIn,
    })

    return response
  } catch (e) {
    console.error('[auth/oauth-session] unexpected error:', e instanceof Error ? e.message : e)
    return NextResponse.json({ error: 'Greška na serveru pri provjeri Google sesije.' }, { status: 500 })
  }
}
