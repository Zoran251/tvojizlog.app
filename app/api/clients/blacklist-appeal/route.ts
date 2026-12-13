import { NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { z } from 'zod'
import { getPublicSupabaseEnv } from '@/lib/env-supabase'
import { getServerSupabaseClient, hasServiceRoleKey } from '@/lib/server-supabase'
import { rateLimitByIpDistributed } from '@/lib/rate-limit'
import { sendSalonAdminEmail } from '@/lib/email/salon-admin-notify'
import { getBearerToken } from '@/lib/salon-auth'
import {
  fetchLatestAppeal,
  formatBlacklistLevelLabel,
  formatBlacklistReasonLabel,
  normalizeBlacklistLevel,
  resolveActiveBlacklistStatus,
  verifyAppealToken,
} from '@/lib/blacklist'

const appealBodySchema = z.object({
  razlog_zalbe: z
    .string()
    .trim()
    .min(10, 'Molimo opišite razlog žalbe u najmanje 10 karaktera.')
    .max(2000, 'Tekst žalbe može imati najviše 2000 karaktera.'),
  appeal_token: z.string().trim().max(2048).optional(),
})

function isMissingAppealTable(msg: string): boolean {
  return /crna_lista_zalbe|relation .* does not exist|schema cache/i.test(msg)
}

export async function GET(request: Request) {
  try {
    const rl = await rateLimitByIpDistributed(request, 'blacklist-appeal-get', {
      maxRequests: 30,
      windowMs: 60_000,
    })
    if (!rl.ok) {
      return NextResponse.json({ error: 'Previše zahtjeva. Pokušajte ponovo za minut.' }, { status: 429 })
    }

    const { url, anonKey, ok } = getPublicSupabaseEnv()
    if (!ok) return NextResponse.json({ error: 'Server nije konfigurisan.' }, { status: 500 })
    if (!hasServiceRoleKey()) {
      return NextResponse.json({ error: 'Server nije konfigurisan.' }, { status: 503 })
    }

    const token = getBearerToken(request)
    if (!token) {
      return NextResponse.json({ error: 'Autentifikacija je obavezna.' }, { status: 401 })
    }

    const anonClient = createClient(url, anonKey, { auth: { persistSession: false, autoRefreshToken: false } })
    const { data: userData, error: userErr } = await anonClient.auth.getUser(token)
    if (userErr || !userData.user) {
      return NextResponse.json({ error: 'Nevažeća sesija.' }, { status: 401 })
    }

    const srv = getServerSupabaseClient()
    if (!srv) return NextResponse.json({ error: 'Server nije konfigurisan.' }, { status: 500 })

    const blStatus = await resolveActiveBlacklistStatus(srv, { authUserId: userData.user.id })
    const latestAppeal = await fetchLatestAppeal(srv, {
      blacklistId: blStatus.blacklist_id,
      authUserId: userData.user.id,
      telefon: blStatus.telefon,
    })

    return NextResponse.json({
      blacklist_status: blStatus,
      latest_appeal: latestAppeal,
    })
  } catch (e) {
    console.error('[blacklist-appeal] GET error:', e instanceof Error ? e.message : e)
    return NextResponse.json({ error: 'Greška servera.' }, { status: 500 })
  }
}

export async function POST(request: Request) {
  try {
    const rl = await rateLimitByIpDistributed(request, 'blacklist-appeal', { maxRequests: 10, windowMs: 60_000 })
    if (!rl.ok) {
      return NextResponse.json({ error: 'Previše zahtjeva. Pokušajte ponovo za minut.' }, { status: 429 })
    }

    if (!hasServiceRoleKey()) {
      return NextResponse.json({ error: 'Server nije konfigurisan.' }, { status: 503 })
    }
    const srv = getServerSupabaseClient()
    if (!srv) return NextResponse.json({ error: 'Server nije konfigurisan.' }, { status: 500 })

    const rawBody = await request.json().catch(() => null)
    const parsed = appealBodySchema.safeParse(rawBody)
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Neispravni podaci žalbe.' },
        { status: 400 },
      )
    }

    const { razlog_zalbe: razlogZalbe, appeal_token: rawAppealToken } = parsed.data

    let authUserId: string | null = null
    let userEmail: string | null = null
    let tokenTelefon: string | null = null

    const bearer = getBearerToken(request)
    if (bearer) {
      const { url, anonKey, ok } = getPublicSupabaseEnv()
      if (!ok) return NextResponse.json({ error: 'Server nije konfigurisan.' }, { status: 500 })
      const anonClient = createClient(url, anonKey, { auth: { persistSession: false, autoRefreshToken: false } })
      const { data: userData, error: userErr } = await anonClient.auth.getUser(bearer)
      if (userErr || !userData.user) {
        return NextResponse.json({ error: 'Sesija je istekla. Prijavite se ponovo.' }, { status: 401 })
      }
      authUserId = userData.user.id
      userEmail = userData.user.email || null
    } else if (rawAppealToken) {
      const verified = verifyAppealToken(rawAppealToken)
      if (!verified) {
        return NextResponse.json(
          { error: 'Token za žalbu je istekao ili nije važeći. Pokušajte prijavu ponovo.' },
          { status: 401 },
        )
      }
      authUserId = verified.uid ?? null
      userEmail = verified.email ?? null
      tokenTelefon = verified.telefon
    } else {
      return NextResponse.json(
        { error: 'Za podnošenje žalbe potrebna je prijava ili validan token blokade.' },
        { status: 401 },
      )
    }

    const blStatus = await resolveActiveBlacklistStatus(srv, {
      authUserId,
      telefon: tokenTelefon,
    })

    if (!blStatus.blocked) {
      return NextResponse.json(
        { error: 'Vaš nalog trenutno nema aktivnu blokadu.' },
        { status: 400 },
      )
    }

    const telefon = blStatus.telefon || tokenTelefon || ''
    if (!telefon) {
      return NextResponse.json(
        { error: 'Nedostaje broj telefona povezan sa blokadom.' },
        { status: 400 },
      )
    }

    let pendingQuery = srv
      .from('crna_lista_zalbe')
      .select('id, status')
      .eq('status', 'na_cekanju')
      .limit(1)

    if (blStatus.blacklist_id) {
      pendingQuery = pendingQuery.eq('blacklist_id', blStatus.blacklist_id)
    } else if (authUserId) {
      pendingQuery = pendingQuery.eq('auth_user_id', authUserId)
    } else {
      pendingQuery = pendingQuery.eq('telefon', telefon)
    }

    const { data: existingPending, error: pendingErr } = await pendingQuery
    if (pendingErr) {
      console.error('[blacklist-appeal] pending check error:', pendingErr.message)
      if (isMissingAppealTable(pendingErr.message)) {
        return NextResponse.json({ error: 'Funkcija žalbi trenutno nije aktivirana u bazi.' }, { status: 503 })
      }
      return NextResponse.json({ error: 'Provjera postojećih žalbi nije uspjela.' }, { status: 500 })
    }

    if (existingPending && existingPending.length > 0) {
      return NextResponse.json(
        { error: 'Već imate aktivnu žalbu na čekanju. Administrator će je uskoro pregledati.' },
        { status: 409 },
      )
    }

    const nivo = normalizeBlacklistLevel(blStatus.nivo)
    const { data: inserted, error: insErr } = await srv
      .from('crna_lista_zalbe')
      .insert({
        blacklist_id: blStatus.blacklist_id ?? null,
        auth_user_id: authUserId,
        telefon,
        ime: blStatus.ime ?? null,
        email: userEmail,
        salon_id: blStatus.salon_id ?? null,
        nivo,
        razlog_blokade: blStatus.razlog ?? null,
        razlog_zalbe: razlogZalbe,
        status: 'na_cekanju',
      })
      .select('id, status, nivo, razlog_zalbe, admin_napomena, created_at, reviewed_at')
      .single()

    if (insErr) {
      console.error('[blacklist-appeal] insert error:', insErr.message)
      if (isMissingAppealTable(insErr.message)) {
        return NextResponse.json({ error: 'Funkcija žalbi trenutno nije aktivirana u bazi.' }, { status: 503 })
      }
      return NextResponse.json({ error: 'Slanje žalbe nije uspjelo.' }, { status: 500 })
    }

    try {
      const emailBody = [
        'Nova žalba kupca na blokadu (crna lista):',
        '',
        `Kupac: ${blStatus.ime || 'Nepoznato'}`,
        `Telefon: ${telefon}`,
        ...(userEmail ? [`Email: ${userEmail}`] : []),
        `Nivo blokade: ${formatBlacklistLevelLabel(nivo)}`,
        `Razlog blokade: ${formatBlacklistReasonLabel(blStatus.razlog)}`,
        '',
        'Tekst žalbe:',
        razlogZalbe,
        '',
        'Pregledajte žalbu u Admin panelu (/admin → Žalbe).',
      ].join('\n')

      void sendSalonAdminEmail({
        subject: `Tvoj Izlog: nova žalba kupca (${formatBlacklistLevelLabel(nivo)})`,
        text: emailBody,
      }).catch((err) => {
        console.error('[blacklist-appeal] Admin email failed:', err)
      })
    } catch {
      // ignore email errors
    }

    return NextResponse.json({
      success: true,
      appeal: inserted,
      message: 'Žalba je uspješno poslata administratoru na provjeru.',
    })
  } catch (e) {
    console.error('[blacklist-appeal] POST error:', e instanceof Error ? e.message : e)
    return NextResponse.json({ error: 'Greška servera.' }, { status: 500 })
  }
}
