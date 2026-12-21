import { NextResponse } from 'next/server'
import { z } from 'zod'
import { verifyPlatformAdmin } from '@/lib/admin-api-auth'
import { verifySameOrigin } from '@/lib/csrf-origin'
import { isPlatformAdminUser } from '@/lib/platform-admin'
import { rateLimitByIpDistributed } from '@/lib/rate-limit'
import { getServerSupabaseClient, hasServiceRoleKey } from '@/lib/server-supabase'
import {
  computeSurveyAnalytics,
  type SurveyResponseRow,
} from '@/lib/survey'
import {
  buildAnonymousSurveyCsv,
  buildConsentedContactsCsv,
} from '@/lib/survey-csv'
import { isUuid, UUID_REGEX } from '@/lib/validation'

export const dynamic = 'force-dynamic'

const patchSchema = z
  .object({
    id: z.string().trim().regex(UUID_REGEX, 'Neispravan ID odgovora.'),
    contact_status: z
      .enum(['new', 'contacted', 'replied', 'meeting_scheduled', 'pilot_started', 'closed'])
      .optional(),
    revoke_contact: z.boolean().optional(),
    revoke_marketing: z.boolean().optional(),
  })
  .refine(
    (data) =>
      data.contact_status !== undefined ||
      data.revoke_contact === true ||
      data.revoke_marketing === true,
    { message: 'Nije navedena nijedna izmjena.' },
  )

function adminErrorResponse(auth: {
  error: string
  status: number
  code?: string
  mfa_enrolled?: boolean
}) {
  return NextResponse.json(
    {
      error: auth.error,
      ...(auth.code ? { code: auth.code } : {}),
      ...(typeof auth.mfa_enrolled === 'boolean' ? { mfa_enrolled: auth.mfa_enrolled } : {}),
    },
    { status: auth.status },
  )
}

function isMissingTableError(message: string): boolean {
  return /survey_responses|relation .* does not exist|schema cache/i.test(message)
}

/**
 * Stroga odbrana u dubini: prije bilo kakvog korištenja privilegovanog Supabase ključa
 * (service role key), eksplicitno provjeravamo:
 *  1. važeću Supabase Auth sesiju (JWT),
 *  2. verifikovan email i aktivno članstvo u public.admin tabeli,
 *  3. 2FA/MFA status (ako je upisan ili obavezan),
 *  4. eksplicitno poklapanje emaila sa dozvoljenim admin nalogom.
 * Admin API nikako ne zavisi isključivo od RLS politika.
 */
async function requirePrivilegedAdmin(request: Request) {
  const auth = await verifyPlatformAdmin(request)
  if (!auth.ok) {
    return { ok: false as const, response: adminErrorResponse(auth) }
  }
  if (!isPlatformAdminUser(auth.user)) {
    return {
      ok: false as const,
      response: NextResponse.json({ error: 'Nemate administratorski pristup.' }, { status: 403 }),
    }
  }
  if (!hasServiceRoleKey()) {
    return {
      ok: false as const,
      response: NextResponse.json({ error: 'Server nije konfigurisan za čitanje anketa.' }, { status: 503 }),
    }
  }
  const db = getServerSupabaseClient()
  if (!db) {
    return {
      ok: false as const,
      response: NextResponse.json({ error: 'Servis baze nije dostupan.' }, { status: 500 }),
    }
  }
  return { ok: true as const, user: auth.user, db }
}

function filterRows(rows: readonly SurveyResponseRow[], params: URLSearchParams): SurveyResponseRow[] {
  const role = params.get('role')?.trim() || ''
  const status = params.get('status')?.trim() || ''
  const interest = params.get('interest')?.trim() || ''
  const query = (params.get('q')?.trim() || '').toLowerCase()

  return rows.filter((row) => {
    if (role === 'owner' || role === 'customer') {
      if (row.role !== role) return false
    }
    if (
      status &&
      ['new', 'contacted', 'replied', 'meeting_scheduled', 'pilot_started', 'closed'].includes(status)
    ) {
      if (row.contact_status !== status) return false
    }
    if (interest && ['info', 'pilot', 'none'].includes(interest)) {
      if (row.contact_interest !== interest) return false
    }
    if (query) {
      const haystack = [
        row.salon_name || '',
        row.contact_email || '',
        row.contact_phone || '',
        row.role,
        row.contact_interest,
        row.contact_status,
        JSON.stringify(row.answers || {}),
      ]
        .join(' ')
        .toLowerCase()
      if (!haystack.includes(query)) return false
    }
    return true
  })
}

export async function GET(request: Request) {
  const rl = await rateLimitByIpDistributed(request, 'admin-ankete-read', {
    maxRequests: 60,
    windowMs: 60_000,
  })
  if (!rl.ok) {
    return NextResponse.json({ error: 'Previše zahtjeva.' }, { status: 429 })
  }

  const guard = await requirePrivilegedAdmin(request)
  if (!guard.ok) return guard.response

  const { data, error } = await guard.db
    .from('survey_responses')
    .select(
      'id, submission_id, role, answers, exact_monthly_price_km, contact_interest, salon_name, contact_email, contact_phone, consent_contact, consent_marketing, consent_version, consent_timestamp, consent_contact_revoked_at, consent_marketing_revoked_at, contact_source, contact_status, created_at',
    )
    .order('created_at', { ascending: false })
    .limit(2000)

  if (error) {
    console.error('[api/admin/ankete] GET error:', error.message)
    const missing = isMissingTableError(error.message)
    return NextResponse.json(
      {
        error: missing
          ? 'Tabela survey_responses još nije kreirana u bazi. Pokrenite migraciju 2026-12-20_survey_responses.sql.'
          : 'Učitavanje odgovora ankete nije uspjelo.',
      },
      { status: missing ? 503 : 500 },
    )
  }

  const allRows = (data || []) as SurveyResponseRow[]
  const url = new URL(request.url)
  const exportType = url.searchParams.get('export')
  const filteredRows = filterRows(allRows, url.searchParams)

  if (exportType === 'anonymous') {
    const csv = buildAnonymousSurveyCsv(filteredRows)
    const dateStamp = new Date().toISOString().slice(0, 10)
    return new NextResponse(csv, {
      status: 200,
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': `attachment; filename="tvoj-izlog-anketa-anonimno-${dateStamp}.csv"`,
        'Cache-Control': 'no-store',
        'X-Content-Type-Options': 'nosniff',
      },
    })
  }

  if (exportType === 'contacts') {
    const csv = buildConsentedContactsCsv(filteredRows)
    const dateStamp = new Date().toISOString().slice(0, 10)
    return new NextResponse(csv, {
      status: 200,
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': `attachment; filename="tvoj-izlog-anketa-kontakti-${dateStamp}.csv"`,
        'Cache-Control': 'no-store',
        'X-Content-Type-Options': 'nosniff',
      },
    })
  }

  // Analitika na filtriranim redovima + ukupna slika za KPI pregled
  const analytics = computeSurveyAnalytics(filteredRows)
  const globalTotals = computeSurveyAnalytics(allRows).totals

  // Odvojimo anonimni istraživački prikaz od liste identifikovanih kontakata
  const contacts = filteredRows
    .filter((r) => r.contact_interest !== 'none')
    .map((r) => ({
      id: r.id,
      role: r.role,
      contact_interest: r.contact_interest,
      contact_status: r.contact_status,
      salon_name: r.salon_name,
      contact_email: r.contact_email,
      contact_phone: r.contact_phone,
      consent_contact: r.consent_contact,
      consent_marketing: r.consent_marketing,
      consent_version: r.consent_version,
      consent_timestamp: r.consent_timestamp,
      consent_contact_revoked_at: r.consent_contact_revoked_at,
      consent_marketing_revoked_at: r.consent_marketing_revoked_at,
      contact_source: r.contact_source,
      created_at: r.created_at,
    }))

  return NextResponse.json(
    {
      rows: filteredRows,
      contacts,
      analytics,
      globalTotals,
    },
    { headers: { 'Cache-Control': 'no-store' } },
  )
}

export async function PATCH(request: Request) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json({ error: 'Neovlašćen izvor zahtjeva.' }, { status: 403 })
  }

  const rl = await rateLimitByIpDistributed(request, 'admin-ankete-write', {
    maxRequests: 40,
    windowMs: 60_000,
  })
  if (!rl.ok) {
    return NextResponse.json({ error: 'Previše zahtjeva.' }, { status: 429 })
  }

  const guard = await requirePrivilegedAdmin(request)
  if (!guard.ok) return guard.response

  const rawBody = await request.json().catch(() => null)
  const parsed = patchSchema.safeParse(rawBody)
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || 'Neispravni podaci za ažuriranje.' },
      { status: 400 },
    )
  }

  const { id, contact_status, revoke_contact, revoke_marketing } = parsed.data

  const { data: current, error: fetchErr } = await guard.db
    .from('survey_responses')
    .select(
      'id, role, contact_interest, contact_status, consent_contact, consent_marketing, consent_contact_revoked_at, consent_marketing_revoked_at',
    )
    .eq('id', id)
    .maybeSingle()

  if (fetchErr) {
    console.error('[api/admin/ankete] PATCH fetch error:', fetchErr.message)
    return NextResponse.json({ error: 'Pronalaženje odgovora nije uspjelo.' }, { status: 500 })
  }
  if (!current) {
    return NextResponse.json({ error: 'Odgovor nije pronađen.' }, { status: 404 })
  }

  const nowIso = new Date().toISOString()
  const updates: Record<string, unknown> = {}

  if (contact_status !== undefined) {
    updates.contact_status = contact_status
  }
  if (revoke_contact) {
    updates.consent_contact = false
    updates.consent_contact_revoked_at = current.consent_contact_revoked_at || nowIso
  }
  if (revoke_marketing) {
    updates.consent_marketing = false
    updates.consent_marketing_revoked_at = current.consent_marketing_revoked_at || nowIso
  }

  const { data: updated, error: updateErr } = await guard.db
    .from('survey_responses')
    .update(updates)
    .eq('id', id)
    .select(
      'id, submission_id, role, answers, exact_monthly_price_km, contact_interest, salon_name, contact_email, contact_phone, consent_contact, consent_marketing, consent_version, consent_timestamp, consent_contact_revoked_at, consent_marketing_revoked_at, contact_source, contact_status, created_at',
    )
    .single()

  if (updateErr) {
    console.error('[api/admin/ankete] PATCH update error:', updateErr.message)
    return NextResponse.json({ error: 'Ažuriranje nije uspjelo.' }, { status: 500 })
  }

  // Ne-PII zapis izmjene statusa ili povlačenja saglasnosti u postojeći audit_log
  try {
    await guard.db.from('audit_log').insert({
      table_name: 'survey_responses',
      record_id: id,
      salon_id: null,
      action: 'UPDATE',
      old_data: {
        role: current.role,
        contact_status: current.contact_status,
        consent_contact: current.consent_contact,
        consent_marketing: current.consent_marketing,
      },
      new_data: {
        role: updated.role,
        contact_status: updated.contact_status,
        consent_contact: updated.consent_contact,
        consent_marketing: updated.consent_marketing,
        consent_contact_revoked_at: updated.consent_contact_revoked_at,
        consent_marketing_revoked_at: updated.consent_marketing_revoked_at,
      },
      changed_by: guard.user.id,
    })
  } catch (auditErr) {
    console.error('[api/admin/ankete] audit_log UPDATE failed:', auditErr)
  }

  return NextResponse.json({ ok: true, data: updated })
}

export async function DELETE(request: Request) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json({ error: 'Neovlašćen izvor zahtjeva.' }, { status: 403 })
  }

  const rl = await rateLimitByIpDistributed(request, 'admin-ankete-write', {
    maxRequests: 40,
    windowMs: 60_000,
  })
  if (!rl.ok) {
    return NextResponse.json({ error: 'Previše zahtjeva.' }, { status: 429 })
  }

  const guard = await requirePrivilegedAdmin(request)
  if (!guard.ok) return guard.response

  const id = new URL(request.url).searchParams.get('id')?.trim() || ''
  if (!isUuid(id)) {
    return NextResponse.json({ error: 'Neispravan ID odgovora.' }, { status: 400 })
  }

  // Uzmi isključivo ne-lične metapodatke za evidenciju brisanja
  const { data: target, error: fetchErr } = await guard.db
    .from('survey_responses')
    .select('id, role, contact_interest, contact_status')
    .eq('id', id)
    .maybeSingle()

  if (fetchErr) {
    console.error('[api/admin/ankete] DELETE fetch error:', fetchErr.message)
    return NextResponse.json({ error: 'Pronalaženje odgovora nije uspjelo.' }, { status: 500 })
  }
  if (!target) {
    return NextResponse.json({ error: 'Odgovor nije pronađen.' }, { status: 404 })
  }

  const { error: deleteErr } = await guard.db
    .from('survey_responses')
    .delete()
    .eq('id', id)

  if (deleteErr) {
    console.error('[api/admin/ankete] DELETE error:', deleteErr.message)
    return NextResponse.json({ error: 'Brisanje odgovora nije uspjelo.' }, { status: 500 })
  }

  // Strogo ne-PII audit_log zapis — bez emaila, telefona, naziva salona ili tekstualnih odgovora
  try {
    await guard.db.from('audit_log').insert({
      table_name: 'survey_responses',
      record_id: id,
      salon_id: null,
      action: 'DELETE',
      old_data: {
        role: target.role,
        had_contact: target.contact_interest !== 'none',
        contact_status: target.contact_status,
      },
      new_data: null,
      changed_by: guard.user.id,
    })
  } catch (auditErr) {
    console.error('[api/admin/ankete] audit_log DELETE failed:', auditErr)
  }

  return NextResponse.json({ ok: true, id })
}
