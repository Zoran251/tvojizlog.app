import { NextResponse } from 'next/server'
import { z } from 'zod'
import { verifyPlatformAdmin } from '@/lib/admin-api-auth'
import { getServerSupabaseClient, hasServiceRoleKey } from '@/lib/server-supabase'
import { normalizePhone } from '@/lib/blacklist'
import { rateLimitByIpDistributed } from '@/lib/rate-limit'
import { isUuid, UUID_REGEX } from '@/lib/validation'

const zalbePatchSchema = z.object({
  id: z.string().trim().regex(UUID_REGEX, 'Neispravan ID žalbe.'),
  action: z.enum(['odobri', 'odbij']),
  admin_napomena: z.string().trim().max(1000, 'Napomena može imati najviše 1000 znakova.').nullable().optional(),
})

function adminErrorResponse(auth: { error: string; status: number; code?: string; mfa_enrolled?: boolean }) {
  return NextResponse.json(
    {
      error: auth.error,
      ...(auth.code ? { code: auth.code } : {}),
      ...(typeof auth.mfa_enrolled === 'boolean' ? { mfa_enrolled: auth.mfa_enrolled } : {}),
    },
    { status: auth.status },
  )
}

export async function GET(request: Request) {
  const rl = await rateLimitByIpDistributed(request, 'admin-zalbe-read', { maxRequests: 60, windowMs: 60_000 })
  if (!rl.ok) return NextResponse.json({ error: 'Previše zahtjeva.' }, { status: 429 })

  const auth = await verifyPlatformAdmin(request)
  if (!auth.ok) return adminErrorResponse(auth)
  if (!hasServiceRoleKey()) {
    return NextResponse.json({ error: 'Server nije konfigurisan.' }, { status: 503 })
  }

  const admin = getServerSupabaseClient()
  if (!admin) return NextResponse.json({ error: 'Servis nije dostupan.' }, { status: 500 })

  const { data: zalbe, error } = await admin
    .from('crna_lista_zalbe')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(500)

  if (error) {
    const missingTable = /crna_lista_zalbe|relation .* does not exist|schema cache/i.test(error.message)
    console.error('[admin/zalbe] GET error:', error.message)
    return NextResponse.json(
      {
        error: missingTable
          ? 'Tabela za žalbe još nije kreirana u bazi.'
          : 'Učitavanje žalbi nije uspjelo.',
      },
      { status: missingTable ? 503 : 400 },
    )
  }

  const salonIds = Array.from(
    new Set((zalbe || []).map((z) => z.salon_id).filter((id): id is string => Boolean(id))),
  )
  let salonMap: Record<string, string> = {}
  if (salonIds.length > 0) {
    const { data: saloni } = await admin.from('saloni').select('id, naziv').in('id', salonIds)
    salonMap = Object.fromEntries((saloni || []).map((s) => [s.id, s.naziv]))
  }

  const enriched = (zalbe || []).map((z) => ({
    ...z,
    salon_naziv: z.salon_id ? salonMap[z.salon_id] || null : null,
  }))
  const pendingCount = enriched.filter((z) => z.status === 'na_cekanju').length

  return NextResponse.json({ data: enriched, pending_count: pendingCount })
}

export async function PATCH(request: Request) {
  const rl = await rateLimitByIpDistributed(request, 'admin-zalbe-write', { maxRequests: 30, windowMs: 60_000 })
  if (!rl.ok) return NextResponse.json({ error: 'Previše zahtjeva.' }, { status: 429 })

  const auth = await verifyPlatformAdmin(request)
  if (!auth.ok) return adminErrorResponse(auth)
  if (!hasServiceRoleKey()) {
    return NextResponse.json({ error: 'Server nije konfigurisan.' }, { status: 503 })
  }

  const admin = getServerSupabaseClient()
  if (!admin) return NextResponse.json({ error: 'Servis nije dostupan.' }, { status: 500 })

  try {
    const rawBody = await request.json().catch(() => null)
    const parsed = zalbePatchSchema.safeParse(rawBody)
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Nedostaje id ili nevažeća akcija (odobri/odbij).' },
        { status: 400 },
      )
    }

    const { id, action, admin_napomena } = parsed.data

    const { data: zalba, error: fetchErr } = await admin
      .from('crna_lista_zalbe')
      .select('*')
      .eq('id', id)
      .maybeSingle()

    if (fetchErr) {
      console.error('[admin/zalbe] fetch error:', fetchErr.message)
      return NextResponse.json({ error: 'Pretraga žalbe nije uspjela.' }, { status: 400 })
    }
    if (!zalba) return NextResponse.json({ error: 'Žalba nije pronađena.' }, { status: 404 })

    const nowIso = new Date().toISOString()
    const napomena = typeof admin_napomena === 'string' ? admin_napomena.trim() || null : null

    if (action === 'odobri') {
      if (zalba.blacklist_id) {
        await admin.from('kupci_crna_lista').delete().eq('id', zalba.blacklist_id)
      }
      if (zalba.auth_user_id) {
        await admin.from('kupci_crna_lista').delete().eq('auth_user_id', zalba.auth_user_id)
        await admin.from('customer_cancel_warnings').delete().eq('auth_user_id', zalba.auth_user_id)
      }
      const normTel = normalizePhone(zalba.telefon)
      if (normTel) {
        const { data: normRows, error: normErr } = await admin
          .from('kupci_crna_lista')
          .select('id')
          .eq('telefon_norm', normTel)

        if (!normErr && normRows && normRows.length > 0) {
          await admin
            .from('kupci_crna_lista')
            .delete()
            .in(
              'id',
              normRows.map((r) => r.id),
            )
        } else {
          const { data: allBl } = await admin
            .from('kupci_crna_lista')
            .select('id, telefon')
            .limit(300)
          const matchingIds = (allBl || [])
            .filter((r) => normalizePhone(r.telefon) === normTel)
            .map((r) => r.id)
          if (matchingIds.length > 0) {
            await admin.from('kupci_crna_lista').delete().in('id', matchingIds)
          }
        }
      }

      const { data: updated, error: updErr } = await admin
        .from('crna_lista_zalbe')
        .update({
          status: 'odobrena',
          admin_napomena: napomena,
          reviewed_at: nowIso,
        })
        .eq('id', id)
        .select('*')
        .single()

      if (updErr) {
        console.error('[admin/zalbe] approve update error:', updErr.message)
        return NextResponse.json({ error: 'Odobravanje žalbe nije uspjelo.' }, { status: 400 })
      }
      return NextResponse.json({
        success: true,
        data: updated,
        message: 'Žalba je odobrena i blokada je obrisana sa crne liste.',
      })
    }

    const { data: updated, error: updErr } = await admin
      .from('crna_lista_zalbe')
      .update({
        status: 'odbijena',
        admin_napomena: napomena,
        reviewed_at: nowIso,
      })
      .eq('id', id)
      .select('*')
      .single()

    if (updErr) {
      console.error('[admin/zalbe] reject update error:', updErr.message)
      return NextResponse.json({ error: 'Odbijanje žalbe nije uspjelo.' }, { status: 400 })
    }
    return NextResponse.json({
      success: true,
      data: updated,
      message: 'Žalba je odbijena.',
    })
  } catch (e) {
    console.error('[admin/zalbe] PATCH unexpected:', e instanceof Error ? e.message : e)
    return NextResponse.json({ error: 'Greška servera.' }, { status: 500 })
  }
}

export async function DELETE(request: Request) {
  const rl = await rateLimitByIpDistributed(request, 'admin-zalbe-write', { maxRequests: 30, windowMs: 60_000 })
  if (!rl.ok) return NextResponse.json({ error: 'Previše zahtjeva.' }, { status: 429 })

  const auth = await verifyPlatformAdmin(request)
  if (!auth.ok) return adminErrorResponse(auth)
  if (!hasServiceRoleKey()) {
    return NextResponse.json({ error: 'Server nije konfigurisan.' }, { status: 503 })
  }

  const admin = getServerSupabaseClient()
  if (!admin) return NextResponse.json({ error: 'Servis nije dostupan.' }, { status: 500 })

  const { searchParams } = new URL(request.url)
  const id = searchParams.get('id')
  if (!id || !isUuid(id)) {
    return NextResponse.json({ error: 'Nedostaje ispravan id.' }, { status: 400 })
  }

  const { error } = await admin.from('crna_lista_zalbe').delete().eq('id', id)
  if (error) {
    console.error('[admin/zalbe] DELETE error:', error.message)
    return NextResponse.json({ error: 'Brisanje žalbe nije uspjelo.' }, { status: 400 })
  }
  return NextResponse.json({ success: true })
}
