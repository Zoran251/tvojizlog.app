import { createClient } from '@supabase/supabase-js'
import { NextResponse } from 'next/server'
import { z } from 'zod'
import { getPublicSupabaseEnv } from '@/lib/env-supabase'
import { buildSalonSlug, fallbackSalonSlug } from '@/lib/slug'
import { buildSalonPublicUrl, CANONICAL_SITE_URL } from '@/lib/public-site-url'
import { rateLimitByIpDistributed } from '@/lib/rate-limit'
import { getBearerToken } from '@/lib/salon-auth'
import { verifySignupProof } from '@/lib/signup-proof'
import { UUID_REGEX } from '@/lib/validation'
import { isCustomerMetadata } from '@/lib/user-role'

const registerInitialSchema = z.object({
  userId: z.string().trim().regex(UUID_REGEX, 'Nevažeći format korisničkog ID-a.'),
  naziv: z.string().trim().min(2, 'Naziv salona mora imati najmanje 2 znaka.').max(120),
  email: z.string().trim().email('Neispravna email adresa.').max(200),
  telefon: z.string().trim().max(40).optional().default(''),
  grad: z.string().trim().max(80).optional().default(''),
  tip: z.string().trim().max(60).optional().default(''),
  referalKod: z.string().trim().max(32).optional(),
  referal_kod: z.string().trim().max(32).optional(),
  prihvatioUslove: z.boolean().optional(),
  signup_proof: z.string().trim().max(1024).optional(),
})

/**
 * Kreiranje reda u `saloni` nakon registracije vlasnika salona.
 * Zahtijeva ili važeći Bearer JWT token vlasnika, ili kratkotrajni HMAC `signup_proof` iz /api/auth/password.
 */
export async function POST(request: Request) {
  const rl = await rateLimitByIpDistributed(request, 'salon-register', { maxRequests: 5, windowMs: 60_000 })
  if (!rl.ok) {
    return NextResponse.json(
      { error: 'Previše zahtjeva. Pokušajte ponovo za minut.' },
      { status: 429 },
    )
  }

  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_SECRET?.trim() || process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() || ''
  if (!serviceKey) {
    return NextResponse.json(
      { error: 'Server konfiguracija nepotpuna.' },
      { status: 503 },
    )
  }

  const { url, anonKey, ok } = getPublicSupabaseEnv()
  if (!ok) {
    return NextResponse.json({ error: 'Server konfiguracija nepotpuna.' }, { status: 500 })
  }

  const admin = createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  })

  try {
    const rawBody = await request.json().catch(() => null)
    const parsed = registerInitialSchema.safeParse(rawBody)
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Nedostaju obavezni podaci.' },
        { status: 400 },
      )
    }

    const { userId: uid, naziv, email, telefon, grad, tip, prihvatioUslove, signup_proof: signupProof } =
      parsed.data
    const referalKodUnos = (parsed.data.referalKod || parsed.data.referal_kod || '').trim().slice(0, 32)

    // Provjera identiteta pozivaoca: Bearer sesija ILI potpisani signup_proof
    let callerAuthorized = false
    const bearer = getBearerToken(request)
    if (bearer) {
      const anonClient = createClient(url, anonKey, {
        auth: { persistSession: false, autoRefreshToken: false },
      })
      const { data: callerData, error: callerErr } = await anonClient.auth.getUser(bearer)
      if (!callerErr && callerData.user && callerData.user.id === uid && !isCustomerMetadata(callerData.user)) {
        callerAuthorized = true
      }
    }

    if (!callerAuthorized && signupProof) {
      const proof = verifySignupProof(signupProof, uid, email)
      if (proof && proof.role !== 'customer') {
        callerAuthorized = true
      }
    }

    if (!callerAuthorized) {
      return NextResponse.json(
        { error: 'Neovlašćen zahtjev za registraciju salona. Ponovite registraciju.' },
        { status: 403 },
      )
    }

    let verifiedUser: { id: string; email?: string; user_metadata?: Record<string, unknown> } | null = null
    for (let attempt = 0; attempt < 6; attempt++) {
      const { data, error: authErr } = await admin.auth.admin.getUserById(uid)
      if (!authErr && data?.user) {
        verifiedUser = data.user
        break
      }
      await new Promise((r) => setTimeout(r, 180 * (attempt + 1)))
    }
    if (!verifiedUser) {
      return NextResponse.json({ error: 'Korisnički nalog nije pronađen.' }, { status: 403 })
    }

    if (isCustomerMetadata(verifiedUser)) {
      return NextResponse.json({ error: 'Nalog kupca ne može kreirati salon.' }, { status: 403 })
    }

    if (verifiedUser.email && verifiedUser.email.toLowerCase() !== email.toLowerCase()) {
      return NextResponse.json({ error: 'Email se ne poklapa sa registrovanim nalogom.' }, { status: 403 })
    }

    const baseSlug = fallbackSalonSlug(buildSalonSlug(naziv))
    let slug = baseSlug
    let suffix = 2
    while (true) {
      const { data: existing } = await admin.from('saloni').select('id').eq('slug', slug).maybeSingle()
      if (!existing) break
      slug = `${baseSlug}-${suffix}`
      suffix += 1
    }

    const insertPayload: Record<string, unknown> = {
      id: uid,
      naziv,
      slug,
      landing_page: buildSalonPublicUrl(slug, CANONICAL_SITE_URL),
      email: email.toLowerCase(),
      telefon,
      grad,
      tip,
      aktivan: true,
      boja_primarna: '#d4af37',
      boja_sekundarna: '#121212',
      boja_akcent: '#f5e17a',
      boja_font: '#f5f0e8',
      prihvatio_uslove: prihvatioUslove === true,
      uslovi_prihvacen_at: prihvatioUslove === true ? new Date().toISOString() : null,
    }
    if (referalKodUnos) {
      insertPayload.referal_kod_prijava = referalKodUnos
    }

    const { error: insErr } = await admin.from('saloni').insert(insertPayload)

    if (insErr) {
      console.error('[register-initial] insert error:', insErr.message)
      return NextResponse.json({ error: 'Kreiranje salona nije uspjelo.' }, { status: 400 })
    }

    return NextResponse.json({ ok: true, slug })
  } catch (e) {
    console.error('[register-initial] unexpected error:', e instanceof Error ? e.message : e)
    return NextResponse.json({ error: 'Greška na serveru.' }, { status: 500 })
  }
}
