import { createClient } from '@supabase/supabase-js'
import { NextResponse } from 'next/server'
import { z } from 'zod'
import { getPublicSupabaseEnv } from '@/lib/env-supabase'
import { APP_ROLE_KEY } from '@/lib/user-role'
import { rateLimitByIpDistributed } from '@/lib/rate-limit'
import { setAuthCookies } from '@/lib/auth-cookies'
import { getServerSupabaseClient } from '@/lib/server-supabase'
import { getBearerToken } from '@/lib/salon-auth'
import { signSignupProof } from '@/lib/signup-proof'
import { validatePasswordComplexity } from '@/lib/validation'
import {
  buildBlockedCustomerMessage,
  fetchLatestAppeal,
  resolveActiveBlacklistStatus,
  signAppealToken,
} from '@/lib/blacklist'

const signinSignupSchema = z.object({
  action: z.enum(['signin', 'signup']),
  email: z.string().trim().email('Unesite ispravnu email adresu.').max(200),
  password: z.string().min(1, 'Lozinka je obavezna.').max(128, 'Lozinka je predugačka.'),
  app_role: z.string().optional(),
  auth_context: z.enum(['customer', 'salon']).optional(),
})

const changePasswordSchema = z.object({
  action: z.literal('change_password'),
  current_password: z.string().min(1, 'Unesite trenutnu lozinku.').max(128),
  new_password: z.string().min(8, 'Nova lozinka mora imati najmanje 8 znakova.').max(128),
})

/**
 * Prijava, registracija i bezbjedna promjena lozinke preko servera.
 */
export async function POST(request: Request) {
  try {
    const rl = await rateLimitByIpDistributed(request, 'auth-password', { maxRequests: 10, windowMs: 60_000 })
    if (!rl.ok) {
      return NextResponse.json(
        { error: 'Previše zahtjeva. Pokušajte ponovo za minut.' },
        { status: 429 },
      )
    }

    const body = await request.json().catch(() => null)
    if (!body || typeof body !== 'object') {
      return NextResponse.json({ error: 'Neispravan format zahtjeva.' }, { status: 400 })
    }

    const { url, anonKey, ok } = getPublicSupabaseEnv()
    if (!ok) {
      return NextResponse.json(
        { error: 'Servis autentifikacije nije konfigurisan.' },
        { status: 500 },
      )
    }

    const supabase = createClient(url, anonKey, {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    })

    // 1) Promjena lozinke uz obaveznu provjeru trenutne lozinke
    if ((body as { action?: unknown }).action === 'change_password') {
      const token = getBearerToken(request)
      if (!token) {
        return NextResponse.json({ error: 'Autentifikacija je obavezna.' }, { status: 401 })
      }

      const parsedChange = changePasswordSchema.safeParse(body)
      if (!parsedChange.success) {
        return NextResponse.json(
          { error: parsedChange.error.issues[0]?.message || 'Neispravni podaci za promjenu lozinke.' },
          { status: 400 },
        )
      }

      const pwErr = validatePasswordComplexity(parsedChange.data.new_password)
      if (pwErr) {
        return NextResponse.json({ error: pwErr }, { status: 400 })
      }

      const { data: userRes, error: userErr } = await supabase.auth.getUser(token)
      const currentUser = userRes.user
      if (userErr || !currentUser || !currentUser.email) {
        return NextResponse.json({ error: 'Sesija je istekla. Prijavite se ponovo.' }, { status: 401 })
      }

      // Verifikuj trenutnu lozinku prije izmjene
      const { error: verifyErr } = await supabase.auth.signInWithPassword({
        email: currentUser.email,
        password: parsedChange.data.current_password,
      })
      if (verifyErr) {
        return NextResponse.json({ error: 'Trenutna lozinka nije tačna.' }, { status: 403 })
      }

      const userClient = createClient(url, anonKey, {
        auth: { autoRefreshToken: false, persistSession: false },
        global: { headers: { Authorization: `Bearer ${token}` } },
      })

      const { error: updErr } = await userClient.auth.updateUser({
        password: parsedChange.data.new_password,
      })
      if (updErr) {
        return NextResponse.json({ error: 'Promjena lozinke nije uspjela.' }, { status: 400 })
      }

      // Vrati svježu sesiju kako bi klijent i kolačići ostali sinhronizovani
      const { data: freshData } = await supabase.auth.signInWithPassword({
        email: currentUser.email,
        password: parsedChange.data.new_password,
      })

      const res = NextResponse.json({
        ok: true,
        session: freshData?.session
          ? {
              access_token: freshData.session.access_token,
              refresh_token: freshData.session.refresh_token,
              expires_in: freshData.session.expires_in,
              expires_at: freshData.session.expires_at,
              token_type: freshData.session.token_type,
            }
          : null,
      })
      if (freshData?.session) {
        setAuthCookies(res, freshData.session)
      }
      return res
    }

    // 2) Prijava / Registracija
    const parsed = signinSignupSchema.safeParse(body)
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Email i lozinka su obavezni.' },
        { status: 400 },
      )
    }

    const { action, email, password, app_role: appRole, auth_context: authContext } = parsed.data

    if (action === 'signin') {
      const { data, error } = await supabase.auth.signInWithPassword({ email, password })
      if (error) {
        const errCode = (error.code || '').toLowerCase()
        const errMsg = (error.message || '').toLowerCase()
        if (errCode === 'email_not_confirmed' || errMsg.includes('email not confirmed')) {
          return NextResponse.json(
            {
              error:
                'Email adresa nije potvrđena. U Supabase → Authentication → Users kliknite na korisnika i potvrdite email (ili ga kreirajte uz Auto Confirm User).',
            },
            { status: 403 },
          )
        }
        if (error.status === 429 || errCode.includes('rate_limit')) {
          return NextResponse.json(
            { error: 'Previše pokušaja prijave. Sačekajte minut pa pokušajte ponovo.' },
            { status: 429 },
          )
        }
        return NextResponse.json({ error: 'Neispravan email ili lozinka.' }, { status: 401 })
      }

      if (authContext === 'customer' && data.user?.id) {
        const srv = getServerSupabaseClient()
        if (srv) {
          const blStatus = await resolveActiveBlacklistStatus(srv, { authUserId: data.user.id })
          if (blStatus.blocked) {
            const latestAppeal = await fetchLatestAppeal(srv, {
              blacklistId: blStatus.blacklist_id,
              authUserId: data.user.id,
              telefon: blStatus.telefon,
            })
            const appealToken = signAppealToken({
              uid: data.user.id,
              blacklist_id: blStatus.blacklist_id ?? null,
              telefon: blStatus.telefon || '',
              ime: blStatus.ime ?? null,
              email: data.user.email || email,
              salon_id: blStatus.salon_id ?? null,
              nivo: blStatus.nivo ?? 1,
              razlog_blokade: blStatus.razlog ?? null,
            })
            return NextResponse.json(
              {
                error: buildBlockedCustomerMessage(blStatus),
                blacklist_status: blStatus,
                appeal_token: appealToken,
                latest_appeal: latestAppeal,
              },
              { status: 403 },
            )
          }
        } else {
          const { data: blocked, error: rpcErr } = await supabase.rpc('je_auth_blokiran', {
            p_uid: data.user.id,
          })
          if (!rpcErr && blocked === true) {
            return NextResponse.json(
              {
                error:
                  'Pristup je blokiran: vaš nalog je na crnoj listi. Ne možete se prijaviti kao kupac. Za pitanja kontaktirajte administratora.',
              },
              { status: 403 },
            )
          }
        }
      }

      const signinResponse = NextResponse.json({
        session: data.session
          ? {
              access_token: data.session.access_token,
              refresh_token: data.session.refresh_token,
              expires_in: data.session.expires_in,
              expires_at: data.session.expires_at,
              token_type: data.session.token_type,
            }
          : null,
        user: data.user ? { id: data.user.id, email: data.user.email, user_metadata: data.user.user_metadata } : null,
      })
      if (data.session) {
        setAuthCookies(signinResponse, data.session)
      }
      return signinResponse
    }

    // action === 'signup'
    const pwCheck = validatePasswordComplexity(password)
    if (pwCheck) {
      return NextResponse.json({ error: pwCheck }, { status: 400 })
    }

    const roleOk = appRole === 'customer'
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      ...(roleOk ? { options: { data: { [APP_ROLE_KEY]: appRole } } } : {}),
    })

    const alreadyRegistered =
      Boolean(error && /already\s*(registered|exists)|user_already_exists/i.test(error.message)) ||
      (!error && Array.isArray(data?.user?.identities) && data.user.identities.length === 0)

    if (alreadyRegistered) {
      const { data: existingLogin, error: existingErr } = await supabase.auth.signInWithPassword({
        email,
        password,
      })
      if (existingErr || !existingLogin.user || !existingLogin.session) {
        return NextResponse.json(
          {
            error:
              'Nalog sa ovom email adresom već postoji. Ako već imate nalog kupca ili salona, unesite svoju postojeću lozinku ili se nastavite sa Google-om.',
          },
          { status: 400 },
        )
      }

      const signupProof = signSignupProof({
        uid: existingLogin.user.id,
        email: existingLogin.user.email || email,
        role: roleOk ? 'customer' : 'salon_owner',
      })

      const reuseResponse = NextResponse.json({
        session: {
          access_token: existingLogin.session.access_token,
          refresh_token: existingLogin.session.refresh_token,
          expires_in: existingLogin.session.expires_in,
          expires_at: existingLogin.session.expires_at,
          token_type: existingLogin.session.token_type,
        },
        user: {
          id: existingLogin.user.id,
          email: existingLogin.user.email,
          user_metadata: existingLogin.user.user_metadata,
        },
        signup_proof: signupProof,
      })
      setAuthCookies(reuseResponse, existingLogin.session)
      return reuseResponse
    }

    if (error) {
      return NextResponse.json(
        { error: 'Registracija nije uspjela. Provjerite unijete podatke ili pokušajte prijavu.' },
        { status: 400 },
      )
    }

    const signupProof = data.user?.id
      ? signSignupProof({
          uid: data.user.id,
          email: data.user.email || email,
          role: roleOk ? 'customer' : 'salon_owner',
        })
      : null

    const signupResponse = NextResponse.json({
      session: data.session
        ? {
            access_token: data.session.access_token,
            refresh_token: data.session.refresh_token,
            expires_in: data.session.expires_in,
            expires_at: data.session.expires_at,
            token_type: data.session.token_type,
          }
        : null,
      user: data.user ? { id: data.user.id, email: data.user.email, user_metadata: data.user.user_metadata } : null,
      signup_proof: signupProof,
    })
    if (data.session) {
      setAuthCookies(signupResponse, data.session)
    }
    return signupResponse
  } catch (e) {
    console.error('[auth/password] unexpected error:', e instanceof Error ? e.message : e)
    return NextResponse.json({ error: 'Greška na serveru.' }, { status: 500 })
  }
}
