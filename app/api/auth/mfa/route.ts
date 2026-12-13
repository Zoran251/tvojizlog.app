import { createClient } from '@supabase/supabase-js'
import { NextResponse } from 'next/server'
import { z } from 'zod'
import { getPublicSupabaseEnv } from '@/lib/env-supabase'
import { rateLimitByIpDistributed } from '@/lib/rate-limit'
import { setAuthCookies } from '@/lib/auth-cookies'
import { UUID_REGEX } from '@/lib/validation'
import { getBearerToken } from '@/lib/salon-auth'

const mfaActionSchema = z.discriminatedUnion('action', [
  z.object({ action: z.literal('enroll') }),
  z.object({ action: z.literal('list') }),
  z.object({
    action: z.literal('challenge'),
    factor_id: z.string().trim().regex(UUID_REGEX, 'Neispravan factor_id.'),
  }),
  z.object({
    action: z.literal('verify'),
    factor_id: z.string().trim().regex(UUID_REGEX, 'Neispravan factor_id.'),
    challenge_id: z.string().trim().regex(UUID_REGEX, 'Neispravan challenge_id.'),
    code: z.string().trim().regex(/^\d{6,8}$/, 'Unesite 6-cifreni kod iz autentifikatora.'),
  }),
  z.object({
    action: z.literal('unenroll'),
    factor_id: z.string().trim().regex(UUID_REGEX, 'Neispravan factor_id.'),
  }),
])

function getUserClient(token: string) {
  const { url, anonKey, ok } = getPublicSupabaseEnv()
  if (!ok) return null
  return createClient(url, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: `Bearer ${token}` } },
  })
}

export async function POST(request: Request) {
  const rl = await rateLimitByIpDistributed(request, 'auth-mfa', { maxRequests: 15, windowMs: 60_000 })
  if (!rl.ok) {
    return NextResponse.json({ error: 'Previše zahtjeva.' }, { status: 429 })
  }

  const authToken = getBearerToken(request)
  if (!authToken) {
    return NextResponse.json({ error: 'Autentifikacija je obavezna.' }, { status: 401 })
  }

  const userClient = getUserClient(authToken)
  if (!userClient) {
    return NextResponse.json({ error: 'Server nije konfigurisan.' }, { status: 500 })
  }

  const { data: userData, error: userError } = await userClient.auth.getUser()
  if (userError || !userData.user) {
    return NextResponse.json({ error: 'Nevažeća sesija.' }, { status: 401 })
  }

  try {
    const rawBody = await request.json().catch(() => null)
    const parsed = mfaActionSchema.safeParse(rawBody)
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Neispravni MFA podaci.' },
        { status: 400 },
      )
    }

    const body = parsed.data

    if (body.action === 'enroll') {
      const { data, error } = await userClient.auth.mfa.enroll({
        factorType: 'totp',
        friendlyName: 'Tvoj Izlog Authenticator',
      })
      if (error) {
        return NextResponse.json({ error: 'Aktivacija 2FA nije uspjela.' }, { status: 400 })
      }
      return NextResponse.json({
        factor_id: data.id,
        totp_uri: data.totp.uri,
        qr_code: data.totp.qr_code,
        secret: data.totp.secret,
      })
    }

    if (body.action === 'challenge') {
      const { data, error } = await userClient.auth.mfa.challenge({ factorId: body.factor_id })
      if (error) {
        return NextResponse.json({ error: 'Pokretanje 2FA provjere nije uspjelo.' }, { status: 400 })
      }
      return NextResponse.json({ challenge_id: data.id })
    }

    if (body.action === 'verify') {
      const { data, error } = await userClient.auth.mfa.verify({
        factorId: body.factor_id,
        challengeId: body.challenge_id,
        code: body.code,
      })
      if (error) {
        return NextResponse.json({ error: 'Uneseni 2FA kod nije tačan ili je istekao.' }, { status: 400 })
      }

      const res = NextResponse.json({ ok: true, session: data })
      const maybeSession = data as unknown as {
        access_token?: string
        refresh_token?: string
        expires_in?: number
      } | null
      if (maybeSession?.access_token && maybeSession?.refresh_token) {
        setAuthCookies(res, {
          access_token: maybeSession.access_token,
          refresh_token: maybeSession.refresh_token,
          expires_in: maybeSession.expires_in,
        })
      }
      return res
    }

    if (body.action === 'unenroll') {
      const { error } = await userClient.auth.mfa.unenroll({ factorId: body.factor_id })
      if (error) {
        return NextResponse.json({ error: 'Uklanjanje 2FA faktora nije uspjelo.' }, { status: 400 })
      }
      return NextResponse.json({ ok: true })
    }

    if (body.action === 'list') {
      const { data, error } = await userClient.auth.mfa.listFactors()
      if (error) {
        return NextResponse.json({ error: 'Učitavanje 2FA faktora nije uspjelo.' }, { status: 400 })
      }
      return NextResponse.json({
        factors: data.totp.map((f) => ({
          id: f.id,
          friendly_name: f.friendly_name,
          status: f.status,
          created_at: f.created_at,
        })),
      })
    }

    return NextResponse.json({ error: 'Nepoznata MFA akcija.' }, { status: 400 })
  } catch (e) {
    console.error('[mfa] error:', e instanceof Error ? e.message : e)
    return NextResponse.json({ error: 'Greška servera.' }, { status: 500 })
  }
}
