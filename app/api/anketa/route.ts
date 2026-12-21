import { NextResponse } from 'next/server'
import { verifySameOrigin } from '@/lib/csrf-origin'
import { rateLimitByIpDistributed } from '@/lib/rate-limit'
import { getServerSupabaseClient, hasServiceRoleKey } from '@/lib/server-supabase'
import {
  CONSENT_VERSION,
  sanitizeSurveyAnswers,
  surveySubmitSchema,
} from '@/lib/survey'

export const dynamic = 'force-dynamic'

function isMissingTableError(message: string): boolean {
  return /survey_responses|relation .* does not exist|schema cache/i.test(message)
}

export async function POST(request: Request) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json({ error: 'Neovlašćen izvor zahtjeva.' }, { status: 403 })
  }

  const rl = await rateLimitByIpDistributed(request, 'public-survey-submit', {
    maxRequests: 12,
    windowMs: 10 * 60_000,
  })
  if (!rl.ok) {
    return NextResponse.json(
      { error: 'Previše pokušaja slanja. Pokušajte ponovo za nekoliko minuta.' },
      { status: 429 },
    )
  }

  const rawBody = await request.json().catch(() => null)
  if (!rawBody || typeof rawBody !== 'object') {
    return NextResponse.json({ error: 'Neispravan format podataka.' }, { status: 400 })
  }

  // Honeypot zaštita protiv automatizovanih botova
  const rawWebsite = (rawBody as { website?: unknown }).website
  if (typeof rawWebsite === 'string' && rawWebsite.trim().length > 0) {
    return NextResponse.json({ ok: true, id: null, duplicate: false })
  }

  const parsed = surveySubmitSchema.safeParse(rawBody)
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0]
    const fieldErrors: Record<string, string> = {}
    for (const issue of parsed.error.issues) {
      const key = issue.path.join('.')
      if (key && !fieldErrors[key]) {
        fieldErrors[key] = issue.message
      }
    }
    return NextResponse.json(
      {
        error: firstIssue?.message || 'Provjerite označena polja i pokušajte ponovo.',
        fieldErrors,
      },
      { status: 400 },
    )
  }

  if (!hasServiceRoleKey()) {
    return NextResponse.json(
      { error: 'Servis za čuvanje ankete trenutno nije dostupan. Pokušajte kasnije.' },
      { status: 503 },
    )
  }

  const db = getServerSupabaseClient()
  if (!db) {
    return NextResponse.json({ error: 'Servis trenutno nije dostupan.' }, { status: 500 })
  }

  const data = parsed.data

  // Serverska idempotentnost preko submission_id — spriječava duple odgovore pri ponovljenom slanju
  const { data: existing, error: existingErr } = await db
    .from('survey_responses')
    .select('id')
    .eq('submission_id', data.submission_id)
    .maybeSingle()

  if (existingErr) {
    if (isMissingTableError(existingErr.message)) {
      return NextResponse.json(
        { error: 'Tabela za anketu još nije kreirana u bazi.' },
        { status: 503 },
      )
    }
    console.error('[api/anketa] idempotency check error:', existingErr.message)
    return NextResponse.json({ error: 'Čuvanje odgovora nije uspjelo.' }, { status: 500 })
  }

  if (existing?.id) {
    return NextResponse.json({ ok: true, id: existing.id, duplicate: true }, { status: 200 })
  }

  const hasContact = data.contact_interest !== 'none'
  const consentContact = hasContact ? data.consent_contact === true : false
  const consentMarketing = hasContact ? data.consent_marketing === true : false
  const hasAnyConsent = consentContact || consentMarketing
  const nowIso = new Date().toISOString()

  const payload = {
    submission_id: data.submission_id,
    role: data.role,
    answers: sanitizeSurveyAnswers(data.role, data.answers),
    exact_monthly_price_km:
      data.role === 'owner' && data.exact_monthly_price_km !== null
        ? Math.round(data.exact_monthly_price_km * 100) / 100
        : null,
    contact_interest: data.contact_interest,
    salon_name: hasContact && data.role === 'owner' ? (data.salon_name || '').trim() || null : null,
    contact_email: hasContact ? (data.contact_email || '').trim().toLowerCase() || null : null,
    contact_phone: hasContact && data.role === 'owner' ? (data.contact_phone || '').trim() || null : null,
    consent_contact: consentContact,
    consent_marketing: consentMarketing,
    consent_version: CONSENT_VERSION,
    consent_timestamp: hasAnyConsent ? nowIso : null,
    consent_contact_revoked_at: null,
    consent_marketing_revoked_at: null,
    contact_source: data.role === 'owner' ? 'pilot_survey_owner' : 'pilot_survey_customer',
    contact_status: 'new' as const,
  }

  const { data: inserted, error: insertErr } = await db
    .from('survey_responses')
    .insert(payload)
    .select('id')
    .single()

  if (insertErr) {
    // Ako je paralelni dupli zahtjev već prošao provjeru i pogodio UNIQUE(submission_id)
    if (insertErr.code === '23505') {
      const { data: concurrent } = await db
        .from('survey_responses')
        .select('id')
        .eq('submission_id', data.submission_id)
        .maybeSingle()
      return NextResponse.json(
        { ok: true, id: concurrent?.id ?? null, duplicate: true },
        { status: 200 },
      )
    }
    if (isMissingTableError(insertErr.message)) {
      return NextResponse.json(
        { error: 'Tabela za anketu još nije kreirana u bazi.' },
        { status: 503 },
      )
    }
    console.error('[api/anketa] insert error:', insertErr.message)
    return NextResponse.json({ error: 'Čuvanje odgovora nije uspjelo. Pokušajte ponovo.' }, { status: 500 })
  }

  return NextResponse.json({ ok: true, id: inserted.id, duplicate: false }, { status: 201 })
}
