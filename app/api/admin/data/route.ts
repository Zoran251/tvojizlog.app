import { NextResponse } from 'next/server'
import { verifyPlatformAdmin } from '@/lib/admin-api-auth'
import { getServerSupabaseClient, hasServiceRoleKey } from '@/lib/server-supabase'
import { rateLimitByIpDistributed } from '@/lib/rate-limit'
import { isSafeImageUrl, isUuid } from '@/lib/validation'
import { inferSalonKategorija, normalizeSalonKategorija } from '@/lib/salon-categories'
import { buildSalonPublicUrl, CANONICAL_SITE_URL } from '@/lib/public-site-url'

const ALLOWED_TABLES = [
  'saloni',
  'usluge',
  'lager',
  'termini',
  'zaposleni',
  'rashodi',
  'lojalnost',
  'kupci_crna_lista',
  'kupac_nalozi',
  'salon_notifications',
  'contact_messages',
] as const

type AllowedTable = (typeof ALLOWED_TABLES)[number]

const EDITABLE_COLUMNS: Record<AllowedTable, readonly string[]> = {
  saloni: [
    'naziv',
    'slug',
    'email',
    'telefon',
    'grad',
    'tip',
    'kategorija',
    'aktivan',
    'opis',
    'adresa',
    'radno_od',
    'radno_do',
    'radni_dani_od',
    'radni_dani_do',
    'subota_od',
    'subota_do',
    'nedelja_od',
    'nedelja_do',
    'nedelja_zatvoreno',
    'logo_url',
    'boja_primarna',
    'boja_sekundarna',
    'boja_akcent',
    'boja_font',
    'landing_page',
    'auto_confirm',
  ],
  usluge: ['salon_id', 'naziv', 'cijena', 'trajanje', 'opis', 'kategorija', 'aktivan', 'slika_url'],
  lager: ['salon_id', 'naziv', 'kategorija', 'kolicina', 'minimum', 'jedinica'],
  termini: [
    'salon_id',
    'client_id',
    'zaposleni_id',
    'usluga_id',
    'ime_klijenta',
    'telefon_klijenta',
    'datum_vrijeme',
    'napomena',
    'status',
  ],
  zaposleni: ['salon_id', 'ime', 'uloga', 'foto_url', 'smjena_od', 'smjena_do', 'pauza_od', 'pauza_do', 'aktivan'],
  rashodi: ['salon_id', 'naziv', 'iznos', 'kategorija', 'datum', 'napomena'],
  lojalnost: ['salon_id', 'aktivan', 'tip', 'svaki_koji', 'vrijednost'],
  kupci_crna_lista: [
    'auth_user_id',
    'telefon',
    'ime',
    'razlog',
    'minuta_pre_otkazivanja',
    'salon_id',
    'termin_id',
    'nivo',
    'broj_prekrsaja',
    'blocked_until',
    'aktivan',
  ],
  kupac_nalozi: ['ime', 'telefon', 'email'],
  salon_notifications: ['salon_id', 'tip', 'title', 'body', 'appointment_id', 'read_at'],
  contact_messages: ['name', 'email', 'phone', 'subject', 'message', 'type', 'status'],
}

const IMAGE_URL_FIELDS = ['logo_url', 'slika_url', 'foto_url'] as const

function pickEditableFields(table: AllowedTable, raw: Record<string, unknown>): Record<string, unknown> {
  const allowed = EDITABLE_COLUMNS[table]
  const out: Record<string, unknown> = {}
  for (const col of allowed) {
    if (col in raw) {
      out[col] = raw[col]
    }
  }
  return out
}

function validateImageFields(payload: Record<string, unknown>): string | null {
  for (const field of IMAGE_URL_FIELDS) {
    if (field in payload && payload[field] !== null && payload[field] !== undefined && payload[field] !== '') {
      if (typeof payload[field] !== 'string' || !isSafeImageUrl(payload[field])) {
        return `Polje ${field} sadrži nedozvoljen ili neispravan format slike.`
      }
    }
  }
  return null
}

function sanitizeCrnaListaPayload(raw: Record<string, unknown>) {
  const out: Record<string, unknown> = { ...raw }
  delete out.salon_naziv

  const nullableCols = ['auth_user_id', 'salon_id', 'termin_id', 'blocked_until', 'ime', 'minuta_pre_otkazivanja']
  for (const col of nullableCols) {
    if (out[col] === '') {
      out[col] = null
    }
  }

  if (out.nivo !== undefined && out.nivo !== '') {
    const n = Number(out.nivo)
    out.nivo = Number.isFinite(n) ? Math.min(3, Math.max(1, Math.trunc(n))) : 1
  }
  if (out.broj_prekrsaja !== undefined && out.broj_prekrsaja !== '') {
    const b = Number(out.broj_prekrsaja)
    out.broj_prekrsaja = Number.isFinite(b) ? Math.max(1, Math.trunc(b)) : 1
  }
  if (out.minuta_pre_otkazivanja !== undefined && out.minuta_pre_otkazivanja !== null) {
    const m = Number(out.minuta_pre_otkazivanja)
    out.minuta_pre_otkazivanja = Number.isFinite(m) ? m : null
  }
  if (out.aktivan !== undefined) {
    out.aktivan = out.aktivan === true || out.aktivan === 'true'
  }
  return out
}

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
  const rl = await rateLimitByIpDistributed(request, 'admin-data-read', { maxRequests: 60, windowMs: 60_000 })
  if (!rl.ok) return NextResponse.json({ error: 'Previše zahtjeva.' }, { status: 429 })

  const auth = await verifyPlatformAdmin(request)
  if (!auth.ok) return adminErrorResponse(auth)
  if (!hasServiceRoleKey()) return NextResponse.json({ error: 'Server nije konfigurisan.' }, { status: 503 })

  const admin = getServerSupabaseClient()
  if (!admin) return NextResponse.json({ error: 'Servis nije dostupan.' }, { status: 500 })

  const { searchParams } = new URL(request.url)
  const table = searchParams.get('table')
  const id = searchParams.get('id')

  if (!table || !ALLOWED_TABLES.includes(table as AllowedTable)) {
    return NextResponse.json({ error: 'Nedozvoljena tabela.' }, { status: 400 })
  }

  if (id) {
    if (!isUuid(id)) {
      return NextResponse.json({ error: 'Neispravan identifikator.' }, { status: 400 })
    }
    const { data, error } = await admin.from(table).select('*').eq('id', id).maybeSingle()
    if (error) {
      console.error('[admin/data] GET single error:', error.message)
      return NextResponse.json({ error: 'Učitavanje podatka nije uspjelo.' }, { status: 400 })
    }
    return NextResponse.json({ data })
  }

  const { data, error } = await admin
    .from(table)
    .select('*')
    .order('created_at', { ascending: false })
    .limit(500)

  if (error) {
    console.error('[admin/data] GET list error:', error.message)
    return NextResponse.json({ error: 'Učitavanje podataka nije uspjelo.' }, { status: 400 })
  }

  if (table === 'kupci_crna_lista' && Array.isArray(data) && data.length > 0) {
    const salonIds = Array.from(
      new Set(
        data
          .map((r) => (r as Record<string, unknown>).salon_id)
          .filter((sid): sid is string => typeof sid === 'string' && sid.length > 0),
      ),
    )
    let salonMap: Record<string, string> = {}
    if (salonIds.length > 0) {
      const { data: saloni } = await admin.from('saloni').select('id, naziv').in('id', salonIds)
      salonMap = Object.fromEntries((saloni || []).map((s) => [s.id, s.naziv]))
    }
    const enriched = data.map((r) => {
      const row = r as Record<string, unknown>
      const sid = typeof row.salon_id === 'string' ? row.salon_id : null
      return {
        ...row,
        salon_naziv: sid ? salonMap[sid] || null : null,
      }
    })
    return NextResponse.json({ data: enriched })
  }

  if (table === 'saloni' && Array.isArray(data)) {
    const normalizedSalons = data.map((r) => {
      const row = r as Record<string, unknown>
      return {
        ...row,
        kategorija: inferSalonKategorija({
          kategorija: typeof row.kategorija === 'string' ? row.kategorija : null,
          tip: typeof row.tip === 'string' ? row.tip : null,
          naziv: typeof row.naziv === 'string' ? row.naziv : null,
        }),
      }
    })
    return NextResponse.json({ data: normalizedSalons })
  }

  return NextResponse.json({ data: data || [] })
}

export async function POST(request: Request) {
  const rl = await rateLimitByIpDistributed(request, 'admin-data-write', { maxRequests: 40, windowMs: 60_000 })
  if (!rl.ok) return NextResponse.json({ error: 'Previše zahtjeva.' }, { status: 429 })

  const auth = await verifyPlatformAdmin(request)
  if (!auth.ok) return adminErrorResponse(auth)
  if (!hasServiceRoleKey()) return NextResponse.json({ error: 'Server nije konfigurisan.' }, { status: 503 })

  const admin = getServerSupabaseClient()
  if (!admin) return NextResponse.json({ error: 'Servis nije dostupan.' }, { status: 500 })

  try {
    const body = (await request.json().catch(() => null)) as Record<string, unknown> | null
    if (!body) return NextResponse.json({ error: 'Neispravan format zahtjeva.' }, { status: 400 })

    const table = body._table as string
    if (!table || !ALLOWED_TABLES.includes(table as AllowedTable)) {
      return NextResponse.json({ error: 'Nedozvoljena tabela.' }, { status: 400 })
    }

    const typedTable = table as AllowedTable
    let insertData = pickEditableFields(typedTable, body)
    if (typedTable === 'kupci_crna_lista') {
      insertData = sanitizeCrnaListaPayload(insertData)
    }

    const imgErr = validateImageFields(insertData)
    if (imgErr) {
      return NextResponse.json({ error: imgErr }, { status: 400 })
    }

    if (typedTable === 'saloni' && 'kategorija' in insertData) {
      if (insertData.kategorija === '' || insertData.kategorija === null) {
        insertData.kategorija = inferSalonKategorija({
          tip: typeof insertData.tip === 'string' ? insertData.tip : null,
          naziv: typeof insertData.naziv === 'string' ? insertData.naziv : null,
        })
      } else {
        const norm = normalizeSalonKategorija(insertData.kategorija)
        if (!norm) {
          return NextResponse.json({ error: 'Neispravna kategorija salona.' }, { status: 400 })
        }
        insertData.kategorija = norm
      }
    }

    if (Object.keys(insertData).length === 0) {
      return NextResponse.json({ error: 'Nema validnih polja za unos.' }, { status: 400 })
    }

    let { data, error } = await admin.from(table).insert(insertData).select().single()
    if (error && typedTable === 'saloni' && /kategorija|column|schema cache/i.test(error.message)) {
      const { kategorija: _k, ...legacyInsert } = insertData
      void _k
      const retry = await admin.from(table).insert(legacyInsert).select().single()
      data = retry.data
      error = retry.error
    }
    if (error) {
      console.error('[admin/data] POST error:', error.message)
      return NextResponse.json({ error: 'Unos podatka nije uspio.' }, { status: 400 })
    }
    return NextResponse.json({ data })
  } catch (e) {
    console.error('[admin/data] POST unexpected:', e instanceof Error ? e.message : e)
    return NextResponse.json({ error: 'Greška servera.' }, { status: 500 })
  }
}

export async function PATCH(request: Request) {
  const rl = await rateLimitByIpDistributed(request, 'admin-data-write', { maxRequests: 40, windowMs: 60_000 })
  if (!rl.ok) return NextResponse.json({ error: 'Previše zahtjeva.' }, { status: 429 })

  const auth = await verifyPlatformAdmin(request)
  if (!auth.ok) return adminErrorResponse(auth)
  if (!hasServiceRoleKey()) return NextResponse.json({ error: 'Server nije konfigurisan.' }, { status: 503 })

  const admin = getServerSupabaseClient()
  if (!admin) return NextResponse.json({ error: 'Servis nije dostupan.' }, { status: 500 })

  try {
    const body = (await request.json().catch(() => null)) as Record<string, unknown> | null
    if (!body) return NextResponse.json({ error: 'Neispravan format zahtjeva.' }, { status: 400 })

    const table = body._table as string
    const id = typeof body.id === 'string' ? body.id.trim() : ''
    if (!table || !ALLOWED_TABLES.includes(table as AllowedTable)) {
      return NextResponse.json({ error: 'Nedozvoljena tabela.' }, { status: 400 })
    }
    if (!id || !isUuid(id)) {
      return NextResponse.json({ error: 'Nedostaje ispravan id.' }, { status: 400 })
    }

    const typedTable = table as AllowedTable
    let updateData = pickEditableFields(typedTable, body)
    if (typedTable === 'kupci_crna_lista') {
      updateData = sanitizeCrnaListaPayload(updateData)
    }

    const imgErr = validateImageFields(updateData)
    if (imgErr) {
      return NextResponse.json({ error: imgErr }, { status: 400 })
    }

    if (typedTable === 'saloni' && 'kategorija' in updateData) {
      if (updateData.kategorija === '' || updateData.kategorija === null) {
        delete updateData.kategorija
      } else {
        const norm = normalizeSalonKategorija(updateData.kategorija)
        if (!norm) {
          return NextResponse.json({ error: 'Neispravna kategorija salona.' }, { status: 400 })
        }
        updateData.kategorija = norm
      }
    }

    if (typedTable === 'saloni' && ('kategorija' in updateData || 'slug' in updateData)) {
      const { data: curSalon } = await admin
        .from('saloni')
        .select('slug, tip, naziv')
        .eq('id', id)
        .maybeSingle()
      const effSlug = (typeof updateData.slug === 'string' ? updateData.slug : curSalon?.slug) || ''
      const effKat =
        normalizeSalonKategorija(updateData.kategorija) ||
        inferSalonKategorija({
          tip: (typeof updateData.tip === 'string' ? updateData.tip : curSalon?.tip) ?? null,
          naziv: (typeof updateData.naziv === 'string' ? updateData.naziv : curSalon?.naziv) ?? null,
        })
      if (effSlug) {
        updateData.landing_page = buildSalonPublicUrl(effSlug, CANONICAL_SITE_URL, effKat)
      }
    }

    if (Object.keys(updateData).length === 0) {
      return NextResponse.json({ error: 'Nema dozvoljenih polja za ažuriranje.' }, { status: 400 })
    }

    let { data, error } = await admin.from(table).update(updateData).eq('id', id).select().single()
    if (error && typedTable === 'saloni' && /kategorija|column|schema cache/i.test(error.message)) {
      const { kategorija: _k, ...legacyUpdate } = updateData
      void _k
      const retry = await admin.from(table).update(legacyUpdate).eq('id', id).select().single()
      data = retry.data
      error = retry.error
    }
    if (error) {
      console.error('[admin/data] PATCH error:', error.message)
      return NextResponse.json({ error: 'Čuvanje izmjena nije uspjelo.' }, { status: 400 })
    }
    return NextResponse.json({ data })
  } catch (e) {
    console.error('[admin/data] PATCH unexpected:', e instanceof Error ? e.message : e)
    return NextResponse.json({ error: 'Greška servera.' }, { status: 500 })
  }
}

export async function DELETE(request: Request) {
  const rl = await rateLimitByIpDistributed(request, 'admin-data-write', { maxRequests: 40, windowMs: 60_000 })
  if (!rl.ok) return NextResponse.json({ error: 'Previše zahtjeva.' }, { status: 429 })

  const auth = await verifyPlatformAdmin(request)
  if (!auth.ok) return adminErrorResponse(auth)
  if (!hasServiceRoleKey()) return NextResponse.json({ error: 'Server nije konfigurisan.' }, { status: 503 })

  const admin = getServerSupabaseClient()
  if (!admin) return NextResponse.json({ error: 'Servis nije dostupan.' }, { status: 500 })

  const { searchParams } = new URL(request.url)
  const table = searchParams.get('table')
  const id = searchParams.get('id')

  if (!table || !ALLOWED_TABLES.includes(table as AllowedTable)) {
    return NextResponse.json({ error: 'Nedozvoljena tabela.' }, { status: 400 })
  }
  if (!id || !isUuid(id)) {
    return NextResponse.json({ error: 'Nedostaje ispravan id.' }, { status: 400 })
  }

  const { error } = await admin.from(table).delete().eq('id', id)
  if (error) {
    console.error('[admin/data] DELETE error:', error.message)
    return NextResponse.json({ error: 'Brisanje zapisa nije uspjelo.' }, { status: 400 })
  }
  return NextResponse.json({ success: true })
}
