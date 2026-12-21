import {
  CONTACT_INTEREST_LABELS,
  ROLE_LABELS,
  type SurveyResponseRow,
} from '@/lib/survey'

const UTF8_BOM = '\uFEFF'

/**
 * Neutralizuje CSV formula injection (=, +, -, @, tab, CR) čak i nakon vodećih razmaka,
 * zatim primjenjuje RFC 4180 escapovanje navodnika i preloma redova.
 */
export function escapeCsvCell(value: unknown): string {
  if (value === null || value === undefined) return ''
  let str = String(value)
  if (str.length === 0) return ''

  // Ako nakon opcionalnih vodećih razmaka počinje opasnim prefiksom formule, dodaj apostrof
  if (/^[\s]*[=+\-@\t\r]/.test(str)) {
    str = `'${str}`
  }

  const mustQuote = /[",\r\n]/.test(str)
  if (mustQuote) {
    return `"${str.replace(/"/g, '""')}"`
  }
  return str
}

function formatAnswer(value: unknown): string {
  if (Array.isArray(value)) return value.join('; ')
  if (typeof value === 'string') return value
  return ''
}

function buildCsv(headers: readonly string[], rows: ReadonlyArray<readonly unknown[]>): string {
  const lines = [headers.map((h) => escapeCsvCell(h)).join(',')]
  for (const row of rows) {
    lines.push(row.map((cell) => escapeCsvCell(cell)).join(','))
  }
  return UTF8_BOM + lines.join('\r\n')
}

/**
 * Izvoz 1: Anonimni istraživački podaci — BEZ emailova, naziva salona, telefona ili submission_id.
 */
export function buildAnonymousSurveyCsv(rows: readonly SurveyResponseRow[]): string {
  const headers = [
    'Datum',
    'Uloga',
    'Vlasnik Q1 (Organizacija)',
    'Vlasnik Q2 (Izazovi)',
    'Vlasnik Q2 (Drugo)',
    'Vlasnik Q3 (Idealan alat)',
    'Vlasnik Q3 (Drugo)',
    'Vlasnik Q4 (Raspon KM)',
    'Vlasnik Q4 (Tačan iznos KM)',
    'Klijent Q1 (Pronalazak)',
    'Klijent Q1 (Drugo)',
    'Klijent Q2 (Zakazivanje)',
    'Klijent Q3 (Smetnje)',
    'Klijent Q3 (Drugo)',
    'Klijent Q4 (Željena platforma)',
    'Klijent Q4 (Drugo)',
    'Interesovanje za kontakt',
    'Marketinška saglasnost aktivna',
  ]

  const dataRows = rows.map((r) => {
    const a = r.answers && typeof r.answers === 'object' ? r.answers : {}
    const isOwner = r.role === 'owner'
    const isCustomer = r.role === 'customer'
    const marketingActive = r.consent_marketing && !r.consent_marketing_revoked_at

    return [
      r.created_at,
      ROLE_LABELS[r.role] || r.role,
      isOwner ? formatAnswer(a.q1_organization) : '',
      isOwner ? formatAnswer(a.q2_challenges) : '',
      isOwner ? formatAnswer(a.q2_challenges_other) : '',
      isOwner ? formatAnswer(a.q3_ideal_tool) : '',
      isOwner ? formatAnswer(a.q3_ideal_tool_other) : '',
      isOwner ? formatAnswer(a.q4_pricing) : '',
      isOwner && r.exact_monthly_price_km !== null ? r.exact_monthly_price_km : '',
      isCustomer ? formatAnswer(a.q1_discovery) : '',
      isCustomer ? formatAnswer(a.q1_discovery_other) : '',
      isCustomer ? formatAnswer(a.q2_booking_method) : '',
      isCustomer ? formatAnswer(a.q3_pain_points) : '',
      isCustomer ? formatAnswer(a.q3_pain_points_other) : '',
      isCustomer ? formatAnswer(a.q4_desired_platform) : '',
      isCustomer ? formatAnswer(a.q4_desired_platform_other) : '',
      CONTACT_INTEREST_LABELS[r.contact_interest] || r.contact_interest,
      marketingActive ? 'Da' : 'Ne',
    ]
  })

  return buildCsv(headers, dataRows)
}

/**
 * Izvoz 2: Kontakti sa aktivnom saglasnošću za kontakt (strogo odvojeno od anonimne analitike).
 */
export function buildConsentedContactsCsv(rows: readonly SurveyResponseRow[]): string {
  const consented = rows.filter(
    (r) =>
      r.contact_interest !== 'none' &&
      r.consent_contact === true &&
      !r.consent_contact_revoked_at &&
      Boolean(r.contact_email),
  )

  const headers = [
    'ID',
    'Datum',
    'Uloga',
    'Tip interesovanja',
    'Status kontakta',
    'Naziv salona',
    'Email',
    'Telefon',
    'Saglasnost za kontakt',
    'Saglasnost za marketing',
    'Verzija saglasnosti',
    'Vrijeme saglasnosti',
    'Povučena saglasnost za kontakt',
    'Povučena saglasnost za marketing',
    'Izvor kontakta',
  ]

  const dataRows = consented.map((r) => [
    r.id,
    r.created_at,
    ROLE_LABELS[r.role] || r.role,
    CONTACT_INTEREST_LABELS[r.contact_interest] || r.contact_interest,
    r.contact_status,
    r.salon_name || '',
    r.contact_email || '',
    r.contact_phone || '',
    r.consent_contact && !r.consent_contact_revoked_at ? 'Da' : 'Ne',
    r.consent_marketing && !r.consent_marketing_revoked_at ? 'Da' : 'Ne',
    r.consent_version,
    r.consent_timestamp || '',
    r.consent_contact_revoked_at || '',
    r.consent_marketing_revoked_at || '',
    r.contact_source,
  ])

  return buildCsv(headers, dataRows)
}
