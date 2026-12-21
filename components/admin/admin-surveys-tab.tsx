'use client'

import React, { useCallback, useEffect, useState } from 'react'
import {
  CONTACT_INTEREST_LABELS,
  CONTACT_STATUS_OPTIONS,
  ROLE_LABELS,
  type ContactStatus,
  type QuestionAnalytics,
  type SurveyAnalytics,
  type SurveyResponseRow,
  type SurveyRole,
} from '@/lib/survey'

interface ContactListItem {
  id: string
  role: SurveyRole
  contact_interest: 'info' | 'pilot' | 'none'
  contact_status: ContactStatus
  salon_name: string | null
  contact_email: string | null
  contact_phone: string | null
  consent_contact: boolean
  consent_marketing: boolean
  consent_version: string
  consent_timestamp: string | null
  consent_contact_revoked_at: string | null
  consent_marketing_revoked_at: string | null
  contact_source: string
  created_at: string
}

interface AdminSurveysResponse {
  rows: SurveyResponseRow[]
  contacts: ContactListItem[]
  analytics: SurveyAnalytics
  globalTotals: SurveyAnalytics['totals']
  error?: string
  code?: string
}

interface Props {
  fetchToken: () => Promise<string>
  onMfaRequired: () => void
}

type SubView = 'analytics' | 'responses' | 'contacts'

function formatDateTime(value: string | null | undefined): string {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return date.toLocaleString('sr-RS', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

function QuestionChartCard({ stat }: { stat: QuestionAnalytics }) {
  return (
    <div className="bg-[#111111] border border-[#d4af37]/20 rounded-2xl p-5">
      <div className="flex items-start justify-between gap-3 mb-1">
        <h4 className="text-sm font-semibold text-[#f5f0e8] leading-snug">
          <span className="text-[#d4af37] tabular-nums mr-1.5">{stat.number}.</span>
          {stat.title}
        </h4>
        <span className="text-xs text-[#f5f0e8]/55 tabular-nums whitespace-nowrap">
          n = {stat.respondentsCount}
        </span>
      </div>
      <p className="text-[11px] text-[#f5f0e8]/45 mb-4">
        {stat.type === 'multi'
          ? `Višestruki izbor (najviše ${stat.maxSelect}). Procenat se računa prema broju ispitanika koji su odgovorili na pitanje — zbir može preći 100%.`
          : 'Jedan izbor. Procenat se računa prema broju ispitanika koji su odgovorili na pitanje.'}
      </p>

      <div className="space-y-3">
        {stat.options.map((opt) => (
          <div key={opt.option}>
            <div className="flex items-baseline justify-between gap-2 text-xs mb-1">
              <span className="text-[#f5f0e8]/85 leading-snug">{opt.option}</span>
              <span className="text-[#d4af37] font-semibold tabular-nums whitespace-nowrap">
                {opt.count} ({opt.percent.toFixed(1)}%)
              </span>
            </div>
            <div className="h-2 rounded-full bg-[#161616] overflow-hidden">
              <div
                className="h-full rounded-full bg-[#d4af37] transition-all duration-300"
                style={{ width: `${Math.min(100, Math.max(0, opt.percent))}%` }}
              />
            </div>
          </div>
        ))}
      </div>

      {stat.otherTexts.length > 0 && (
        <div className="mt-4 pt-3 border-t border-white/10">
          <p className="text-[11px] uppercase tracking-wider text-[#f5f0e8]/50 mb-2">
            Upisani odgovori za „Nešto drugo“ ({stat.otherTexts.length}):
          </p>
          <ul className="space-y-1 text-xs text-[#f5f0e8]/80 list-disc pl-4">
            {stat.otherTexts.slice(0, 15).map((txt, idx) => (
              <li key={`${stat.id}-other-${idx}`}>{txt}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}

export function AdminSurveysTab({ fetchToken, onMfaRequired }: Props) {
  const [subView, setSubView] = useState<SubView>('analytics')
  const [roleFilter, setRoleFilter] = useState<'all' | SurveyRole>('all')
  const [statusFilter, setStatusFilter] = useState<'all' | ContactStatus>('all')
  const [searchQuery, setSearchQuery] = useState('')
  const [loading, setLoading] = useState(true)
  const [busyId, setBusyId] = useState<string | null>(null)
  const [exporting, setExporting] = useState<'anonymous' | 'contacts' | null>(null)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  const [data, setData] = useState<AdminSurveysResponse | null>(null)
  const [selectedId, setSelectedId] = useState<string | null>(null)

  const loadData = useCallback(
    async (opts?: { role?: 'all' | SurveyRole; status?: 'all' | ContactStatus; q?: string }) => {
      const r = opts?.role ?? roleFilter
      const s = opts?.status ?? statusFilter
      const q = (opts?.q ?? searchQuery).trim()

      setLoading(true)
      setError('')
      try {
        const token = await fetchToken()
        const params = new URLSearchParams()
        if (r !== 'all') params.set('role', r)
        if (s !== 'all') params.set('status', s)
        if (q) params.set('q', q)

        const queryStr = params.toString()
        const res = await fetch(`/api/admin/ankete${queryStr ? `?${queryStr}` : ''}`, {
          headers: { Authorization: `Bearer ${token}` },
          cache: 'no-store',
        })
        const json = (await res.json()) as AdminSurveysResponse
        if (!res.ok) {
          if (json.code === 'MFA_REQUIRED') {
            onMfaRequired()
            return
          }
          throw new Error(json.error || 'Učitavanje anketa nije uspjelo.')
        }
        setData(json)
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Greška pri učitavanju anketa.')
      } finally {
        setLoading(false)
      }
    },
    [fetchToken, onMfaRequired, roleFilter, statusFilter, searchQuery],
  )

  useEffect(() => {
    let active = true
    const timer = setTimeout(() => {
      if (active) void loadData()
    }, 0)
    return () => {
      active = false
      clearTimeout(timer)
    }
  }, [loadData])

  const handleExport = async (kind: 'anonymous' | 'contacts') => {
    setExporting(kind)
    setError('')
    try {
      const token = await fetchToken()
      const params = new URLSearchParams({ export: kind })
      if (roleFilter !== 'all') params.set('role', roleFilter)
      if (statusFilter !== 'all') params.set('status', statusFilter)
      if (searchQuery.trim()) params.set('q', searchQuery.trim())

      const res = await fetch(`/api/admin/ankete?${params.toString()}`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      if (!res.ok) {
        const errJson = (await res.json().catch(() => ({}))) as { error?: string; code?: string }
        if (errJson.code === 'MFA_REQUIRED') {
          onMfaRequired()
          return
        }
        throw new Error(errJson.error || 'Izvoz CSV fajla nije uspio.')
      }

      const blob = await res.blob()
      const url = URL.createObjectURL(blob)
      const anchor = document.createElement('a')
      const dateStamp = new Date().toISOString().slice(0, 10)
      anchor.href = url
      anchor.download =
        kind === 'anonymous'
          ? `tvoj-izlog-anketa-anonimno-${dateStamp}.csv`
          : `tvoj-izlog-anketa-kontakti-${dateStamp}.csv`
      document.body.appendChild(anchor)
      anchor.click()
      anchor.remove()
      URL.revokeObjectURL(url)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Izvoz nije uspio.')
    } finally {
      setExporting(null)
    }
  }

  const handlePatch = async (
    id: string,
    payload: { contact_status?: ContactStatus; revoke_contact?: boolean; revoke_marketing?: boolean },
    feedbackText: string,
  ) => {
    setBusyId(id)
    setError('')
    setSuccess('')
    try {
      const token = await fetchToken()
      const res = await fetch('/api/admin/ankete', {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ id, ...payload }),
      })
      const json = (await res.json()) as { error?: string; code?: string }
      if (!res.ok) {
        if (json.code === 'MFA_REQUIRED') {
          onMfaRequired()
          return
        }
        throw new Error(json.error || 'Ažuriranje nije uspjelo.')
      }
      setSuccess(feedbackText)
      setTimeout(() => setSuccess(''), 3500)
      await loadData()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Greška pri ažuriranju.')
    } finally {
      setBusyId(null)
    }
  }

  const handleDelete = async (id: string) => {
    if (!confirm('Da li ste sigurni da želite trajno obrisati ovaj odgovor?')) return
    setBusyId(id)
    setError('')
    setSuccess('')
    try {
      const token = await fetchToken()
      const res = await fetch(`/api/admin/ankete?id=${encodeURIComponent(id)}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      })
      const json = (await res.json()) as { error?: string; code?: string }
      if (!res.ok) {
        if (json.code === 'MFA_REQUIRED') {
          onMfaRequired()
          return
        }
        throw new Error(json.error || 'Brisanje nije uspjelo.')
      }
      if (selectedId === id) setSelectedId(null)
      setSuccess('Odgovor je trajno obrisan i evidentiran u audit logu bez ličnih podataka.')
      setTimeout(() => setSuccess(''), 4000)
      await loadData()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Greška pri brisanju.')
    } finally {
      setBusyId(null)
    }
  }

  const rows = data?.rows || []
  const contacts = data?.contacts || []
  const totals = data?.analytics.totals || {
    all: 0,
    owners: 0,
    customers: 0,
    interestedInfo: 0,
    interestedPilot: 0,
    marketingConsent: 0,
  }
  const pricing = data?.analytics.pricing
  const selectedRow = rows.find((r) => r.id === selectedId) || null
  const selectedContact = contacts.find((c) => c.id === selectedId) || null

  return (
    <div className="space-y-5">
      {/* Kontrolna traka: filteri i odvojeni CSV izvozi */}
      <div className="bg-[#111111] border border-[#d4af37]/25 rounded-2xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-[#f5f0e8]">Pilot Ankete</h2>
            <p className="text-xs text-[#f5f0e8]/55">
              Anonimna analitika i identifikovani kontakti su strogo razdvojeni.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={exporting !== null || rows.length === 0}
              onClick={() => void handleExport('anonymous')}
              className="min-h-[40px] px-3.5 rounded-xl border border-[#d4af37]/40 bg-[#161616] text-xs font-medium text-[#d4af37] hover:bg-[#d4af37]/10 disabled:opacity-50 cursor-pointer transition-colors"
            >
              {exporting === 'anonymous' ? 'Izvoz…' : 'Izvezi anonimnu analitiku (CSV)'}
            </button>
            <button
              type="button"
              disabled={exporting !== null || contacts.length === 0}
              onClick={() => void handleExport('contacts')}
              className="min-h-[40px] px-3.5 rounded-xl bg-[#d4af37] hover:bg-[#e8c95a] text-xs font-semibold text-[#0a0a0a] disabled:opacity-50 cursor-pointer transition-colors"
            >
              {exporting === 'contacts' ? 'Izvoz…' : 'Izvezi kontakte sa saglasnošću (CSV)'}
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex rounded-xl border border-white/10 bg-[#161616] p-1 gap-1">
            {(
              [
                { id: 'all', label: 'Sve uloge' },
                { id: 'owner', label: 'Vlasnici salona' },
                { id: 'customer', label: 'Klijenti' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setRoleFilter(opt.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                  roleFilter === opt.id
                    ? 'bg-[#d4af37]/15 text-[#d4af37]'
                    : 'text-[#f5f0e8]/60 hover:text-[#f5f0e8]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'all' | ContactStatus)}
            aria-label="Filter statusa kontakta"
            className="min-h-[38px] px-3 rounded-xl bg-[#161616] border border-white/10 text-xs text-[#f5f0e8]"
          >
            <option value="all">Svi statusi kontakta</option>
            {CONTACT_STATUS_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>

          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Pretraga (salon, email, odgovor)…"
            className="min-h-[38px] flex-1 min-w-[180px] px-3.5 rounded-xl bg-[#161616] border border-white/10 text-xs text-[#f5f0e8] placeholder:text-[#f5f0e8]/35"
          />

          <button
            type="button"
            onClick={() => void loadData()}
            className="min-h-[38px] px-3.5 rounded-xl border border-white/15 bg-[#161616] text-xs text-[#f5f0e8]/80 hover:border-[#d4af37]/50 cursor-pointer"
          >
            Osvježi
          </button>
        </div>
      </div>

      {error && (
        <div className="bg-[#dc3232]/10 border border-[#dc3232]/35 rounded-xl px-4 py-3 text-sm text-[#ff6b6b]">
          {error}
        </div>
      )}
      {success && (
        <div className="bg-[#32c864]/10 border border-[#32c864]/35 rounded-xl px-4 py-3 text-sm text-[#4caf81]">
          {success}
        </div>
      )}

      {/* Strogo razdvojeni KPI brojači */}
      <div className="grid grid-cols-2 lg:grid-cols-6 gap-3">
        {[
          { label: 'Ukupno odgovora', value: totals.all, accent: false },
          { label: 'Vlasnici salona', value: totals.owners, accent: false },
          { label: 'Klijenti', value: totals.customers, accent: false },
          { label: 'Za informacije', value: totals.interestedInfo, accent: true },
          { label: 'Za pilot-testiranje', value: totals.interestedPilot, accent: true },
          { label: 'Marketing saglasnost', value: totals.marketingConsent, accent: true },
        ].map((kpi) => (
          <div
            key={kpi.label}
            className="bg-[#111111] border border-[#d4af37]/20 rounded-xl p-4"
          >
            <div className="text-[11px] text-[#f5f0e8]/55 leading-snug mb-1">{kpi.label}</div>
            <div
              className={`text-2xl font-bold tabular-nums ${
                kpi.accent ? 'text-[#d4af37]' : 'text-[#f5f0e8]'
              }`}
            >
              {kpi.value}
            </div>
          </div>
        ))}
      </div>

      {/* Podtabovi: Analitika vs Svi odgovori vs Kontakti */}
      <div className="flex flex-wrap gap-2 border-b border-white/10 pb-3">
        {(
          [
            { id: 'analytics', label: 'Analitika i grafikoni' },
            { id: 'responses', label: `Svi odgovori (${rows.length})` },
            { id: 'contacts', label: `Kontakti sa saglasnošću (${contacts.length})` },
          ] as const
        ).map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => {
              setSubView(item.id)
              setSelectedId(null)
            }}
            className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-medium transition-colors cursor-pointer ${
              subView === item.id
                ? 'bg-[#d4af37]/15 border border-[#d4af37] text-[#d4af37]'
                : 'bg-[#111111] border border-white/10 text-[#f5f0e8]/65 hover:text-[#f5f0e8]'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {loading && !data ? (
        <div className="bg-[#111111] border border-white/10 rounded-2xl p-10 text-center text-sm text-[#f5f0e8]/55">
          Učitavanje rezultata ankete…
        </div>
      ) : subView === 'analytics' ? (
        <div className="space-y-6">
          {/* Blok spremnosti na plaćanje (isključivo tačni iznosi) */}
          {(roleFilter === 'all' || roleFilter === 'owner') && (
            <div className="bg-[#111111] border border-[#d4af37]/30 rounded-2xl p-5 sm:p-6">
              <h3 className="text-sm font-semibold text-[#d4af37] uppercase tracking-wider mb-1">
                Tačni iznosi spremnosti na plaćanje (KM mjesečno)
              </h3>
              <p className="text-xs text-[#f5f0e8]/55 mb-4">
                Statistika se računa isključivo iz stvarno upisanih tačnih iznosa — bez izmišljenih
                srednjih vrijednosti raspona.
              </p>

              {!pricing || pricing.exactCount === 0 ? (
                <p className="text-sm text-[#f5f0e8]/75 font-medium">Nema dovoljno podataka.</p>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                  <div className="bg-[#161616] rounded-xl p-4 border border-white/5">
                    <div className="text-[11px] text-[#f5f0e8]/55 mb-1">Prosjek</div>
                    <div className="text-xl font-bold text-[#d4af37] tabular-nums">
                      {pricing.meanKm?.toFixed(2)} KM
                    </div>
                  </div>
                  <div className="bg-[#161616] rounded-xl p-4 border border-white/5">
                    <div className="text-[11px] text-[#f5f0e8]/55 mb-1">Medijana</div>
                    <div className="text-xl font-bold text-[#d4af37] tabular-nums">
                      {pricing.medianKm?.toFixed(2)} KM
                    </div>
                  </div>
                  <div className="bg-[#161616] rounded-xl p-4 border border-white/5">
                    <div className="text-[11px] text-[#f5f0e8]/55 mb-1">Broj tačnih unosa</div>
                    <div className="text-xl font-bold text-[#f5f0e8] tabular-nums">
                      {pricing.exactCount}
                    </div>
                  </div>
                  <div className="bg-[#161616] rounded-xl p-4 border border-white/5">
                    <div className="text-[11px] text-[#f5f0e8]/55 mb-1">Raspon</div>
                    <div className="text-base font-semibold text-[#f5f0e8] tabular-nums pt-1">
                      {pricing.minKm} – {pricing.maxKm} KM
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {(roleFilter === 'all' || roleFilter === 'owner') && (
            <div className="space-y-4">
              <h3 className="text-base font-semibold text-[#f5f0e8]">
                Vlasnici salona / biznisa ({totals.owners})
              </h3>
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {(data?.analytics.ownerQuestions || []).map((stat) => (
                  <QuestionChartCard key={stat.id} stat={stat} />
                ))}
              </div>
            </div>
          )}

          {(roleFilter === 'all' || roleFilter === 'customer') && (
            <div className="space-y-4">
              <h3 className="text-base font-semibold text-[#f5f0e8]">
                Klijenti / korisnici usluga ({totals.customers})
              </h3>
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {(data?.analytics.customerQuestions || []).map((stat) => (
                  <QuestionChartCard key={stat.id} stat={stat} />
                ))}
              </div>
            </div>
          )}
        </div>
      ) : subView === 'responses' ? (
        <div className="grid grid-cols-1 lg:grid-cols-5 gap-4">
          <div className="lg:col-span-2 bg-[#111111] border border-[#d4af37]/20 rounded-2xl p-4 space-y-2 max-h-[65vh] overflow-y-auto">
            {rows.length === 0 ? (
              <p className="text-sm text-[#f5f0e8]/50 py-6 text-center">Nema sačuvanih odgovora.</p>
            ) : (
              rows.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => setSelectedId(r.id)}
                  className={`w-full text-left p-3.5 rounded-xl border transition-colors cursor-pointer ${
                    selectedId === r.id
                      ? 'bg-[#d4af37]/12 border-[#d4af37]'
                      : 'bg-[#161616] border-white/10 hover:border-[#d4af37]/40'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-xs mb-1">
                    <span className="font-semibold text-[#f5f0e8]">
                      {ROLE_LABELS[r.role]}
                    </span>
                    <span className="text-[#f5f0e8]/45 tabular-nums">
                      {formatDateTime(r.created_at)}
                    </span>
                  </div>
                  <div className="text-[11px] text-[#f5f0e8]/60">
                    {CONTACT_INTEREST_LABELS[r.contact_interest]}
                    {r.role === 'owner' && r.exact_monthly_price_km !== null
                      ? ` · ${r.exact_monthly_price_km} KM`
                      : ''}
                  </div>
                </button>
              ))
            )}
          </div>

          <div className="lg:col-span-3 bg-[#111111] border border-[#d4af37]/20 rounded-2xl p-5">
            {!selectedRow ? (
              <p className="text-sm text-[#f5f0e8]/50 py-12 text-center">
                Izaberite odgovor sa lijeve strane za detaljan pregled.
              </p>
            ) : (
              <div className="space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-white/10 pb-3">
                  <div>
                    <h4 className="text-base font-semibold text-[#f5f0e8]">
                      {ROLE_LABELS[selectedRow.role]}
                    </h4>
                    <p className="text-xs text-[#f5f0e8]/55 tabular-nums">
                      {formatDateTime(selectedRow.created_at)} · ID: {selectedRow.id.slice(0, 8)}…
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={busyId === selectedRow.id}
                    onClick={() => void handleDelete(selectedRow.id)}
                    className="px-3.5 py-2 rounded-xl border border-[#dc3232]/40 bg-[#dc3232]/10 text-xs font-semibold text-[#ff6b6b] hover:bg-[#dc3232]/20 cursor-pointer disabled:opacity-50"
                  >
                    {busyId === selectedRow.id ? 'Brisanje…' : 'Trajno obriši'}
                  </button>
                </div>

                <div className="space-y-3">
                  {Object.entries(selectedRow.answers || {}).map(([k, v]) => (
                    <div key={k} className="bg-[#161616] rounded-xl p-3.5 border border-white/5">
                      <div className="text-[11px] text-[#d4af37] font-medium mb-1">{k}</div>
                      <div className="text-sm text-[#f5f0e8]/90">
                        {Array.isArray(v) ? v.join(', ') : String(v || '—')}
                      </div>
                    </div>
                  ))}
                  {selectedRow.role === 'owner' && selectedRow.exact_monthly_price_km !== null && (
                    <div className="bg-[#161616] rounded-xl p-3.5 border border-[#d4af37]/25">
                      <div className="text-[11px] text-[#d4af37] font-medium mb-1">
                        Tačan mjesečni iznos (KM)
                      </div>
                      <div className="text-sm font-semibold text-[#f5f0e8] tabular-nums">
                        {selectedRow.exact_monthly_price_km} KM
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-5 gap-4">
          <div className="lg:col-span-2 bg-[#111111] border border-[#d4af37]/20 rounded-2xl p-4 space-y-2 max-h-[65vh] overflow-y-auto">
            {contacts.length === 0 ? (
              <p className="text-sm text-[#f5f0e8]/50 py-6 text-center">
                Nema ostavljenih kontakata.
              </p>
            ) : (
              contacts.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setSelectedId(c.id)}
                  className={`w-full text-left p-3.5 rounded-xl border transition-colors cursor-pointer ${
                    selectedId === c.id
                      ? 'bg-[#d4af37]/12 border-[#d4af37]'
                      : 'bg-[#161616] border-white/10 hover:border-[#d4af37]/40'
                  }`}
                >
                  <div className="text-sm font-semibold text-[#f5f0e8]">
                    {c.salon_name || c.contact_email || 'Kontakt'}
                  </div>
                  <div className="text-[11px] text-[#f5f0e8]/60 mt-0.5">
                    {ROLE_LABELS[c.role]} · {CONTACT_INTEREST_LABELS[c.contact_interest]}
                  </div>
                  <div className="text-[11px] text-[#d4af37] mt-1">
                    Status:{' '}
                    {CONTACT_STATUS_OPTIONS.find((s) => s.value === c.contact_status)?.label ||
                      c.contact_status}
                  </div>
                </button>
              ))
            )}
          </div>

          <div className="lg:col-span-3 bg-[#111111] border border-[#d4af37]/20 rounded-2xl p-5">
            {!selectedContact ? (
              <p className="text-sm text-[#f5f0e8]/50 py-12 text-center">
                Izaberite kontakt sa lijeve strane za upravljanje statusom i saglasnostima.
              </p>
            ) : (
              <div className="space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-white/10 pb-3">
                  <div>
                    <h4 className="text-base font-semibold text-[#f5f0e8]">
                      {selectedContact.salon_name || selectedContact.contact_email}
                    </h4>
                    <p className="text-xs text-[#f5f0e8]/55">
                      {ROLE_LABELS[selectedContact.role]} ·{' '}
                      {CONTACT_INTEREST_LABELS[selectedContact.contact_interest]}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={busyId === selectedContact.id}
                    onClick={() => void handleDelete(selectedContact.id)}
                    className="px-3.5 py-2 rounded-xl border border-[#dc3232]/40 bg-[#dc3232]/10 text-xs font-semibold text-[#ff6b6b] hover:bg-[#dc3232]/20 cursor-pointer disabled:opacity-50"
                  >
                    Obriši zapis
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                  <div className="bg-[#161616] rounded-xl p-3.5 border border-white/5">
                    <div className="text-[11px] text-[#f5f0e8]/50 mb-1">Email</div>
                    <div className="text-[#f5f0e8] break-all">
                      {selectedContact.contact_email || '—'}
                    </div>
                  </div>
                  <div className="bg-[#161616] rounded-xl p-3.5 border border-white/5">
                    <div className="text-[11px] text-[#f5f0e8]/50 mb-1">Telefon</div>
                    <div className="text-[#f5f0e8] tabular-nums">
                      {selectedContact.contact_phone || '—'}
                    </div>
                  </div>
                  <div className="bg-[#161616] rounded-xl p-3.5 border border-white/5">
                    <div className="text-[11px] text-[#f5f0e8]/50 mb-1">Verzija i vrijeme saglasnosti</div>
                    <div className="text-xs text-[#f5f0e8]/85 tabular-nums">
                      {selectedContact.consent_version} ·{' '}
                      {formatDateTime(selectedContact.consent_timestamp)}
                    </div>
                  </div>
                  <div className="bg-[#161616] rounded-xl p-3.5 border border-white/5">
                    <div className="text-[11px] text-[#f5f0e8]/50 mb-1">Izvor kontakta</div>
                    <div className="text-xs text-[#f5f0e8]/85">
                      {selectedContact.contact_source}
                    </div>
                  </div>
                </div>

                <div className="bg-[#161616] rounded-xl p-4 border border-white/10 space-y-2">
                  <label className="block text-xs text-[#f5f0e8]/70 font-medium">
                    Status kontakta
                  </label>
                  <select
                    value={selectedContact.contact_status}
                    disabled={busyId === selectedContact.id}
                    onChange={(e) =>
                      void handlePatch(
                        selectedContact.id,
                        { contact_status: e.target.value as ContactStatus },
                        'Status kontakta je ažuriran.',
                      )
                    }
                    className="w-full min-h-[42px] px-3 rounded-xl bg-[#111111] border border-[#d4af37]/35 text-sm text-[#f5f0e8]"
                  >
                    {CONTACT_STATUS_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="bg-[#161616] rounded-xl p-4 border border-white/10 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="text-xs font-medium text-[#f5f0e8]">
                        Saglasnost za kontakt:{' '}
                        <span
                          className={
                            selectedContact.consent_contact &&
                            !selectedContact.consent_contact_revoked_at
                              ? 'text-[#4caf81]'
                              : 'text-[#ff6b6b]'
                          }
                        >
                          {selectedContact.consent_contact &&
                          !selectedContact.consent_contact_revoked_at
                            ? 'Aktivna'
                            : 'Povučena'}
                        </span>
                      </div>
                      {selectedContact.consent_contact_revoked_at && (
                        <div className="text-[11px] text-[#f5f0e8]/55 tabular-nums">
                          Povučena: {formatDateTime(selectedContact.consent_contact_revoked_at)}
                        </div>
                      )}
                    </div>
                    {selectedContact.consent_contact &&
                      !selectedContact.consent_contact_revoked_at && (
                        <button
                          type="button"
                          disabled={busyId === selectedContact.id}
                          onClick={() =>
                            void handlePatch(
                              selectedContact.id,
                              { revoke_contact: true },
                              'Evidentirano je povlačenje saglasnosti za kontakt.',
                            )
                          }
                          className="px-3 py-1.5 rounded-lg border border-[#d4af37]/40 text-xs text-[#d4af37] hover:bg-[#d4af37]/10 cursor-pointer disabled:opacity-50"
                        >
                          Povuci saglasnost
                        </button>
                      )}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/10">
                    <div>
                      <div className="text-xs font-medium text-[#f5f0e8]">
                        Marketinška saglasnost:{' '}
                        <span
                          className={
                            selectedContact.consent_marketing &&
                            !selectedContact.consent_marketing_revoked_at
                              ? 'text-[#4caf81]'
                              : 'text-[#f5f0e8]/55'
                          }
                        >
                          {selectedContact.consent_marketing &&
                          !selectedContact.consent_marketing_revoked_at
                            ? 'Aktivna'
                            : selectedContact.consent_marketing_revoked_at
                              ? 'Povučena'
                              : 'Nije data'}
                        </span>
                      </div>
                      {selectedContact.consent_marketing_revoked_at && (
                        <div className="text-[11px] text-[#f5f0e8]/55 tabular-nums">
                          Povučena: {formatDateTime(selectedContact.consent_marketing_revoked_at)}
                        </div>
                      )}
                    </div>
                    {selectedContact.consent_marketing &&
                      !selectedContact.consent_marketing_revoked_at && (
                        <button
                          type="button"
                          disabled={busyId === selectedContact.id}
                          onClick={() =>
                            void handlePatch(
                              selectedContact.id,
                              { revoke_marketing: true },
                              'Evidentirano je povlačenje marketinške saglasnosti.',
                            )
                          }
                          className="px-3 py-1.5 rounded-lg border border-[#d4af37]/40 text-xs text-[#d4af37] hover:bg-[#d4af37]/10 cursor-pointer disabled:opacity-50"
                        >
                          Povuci marketing
                        </button>
                      )}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
