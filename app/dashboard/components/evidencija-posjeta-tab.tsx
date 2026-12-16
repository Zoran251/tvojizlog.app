'use client'

import React, { useMemo, useState } from 'react'
import { AlertTriangle, Check, Pencil, Plus, Search, Trash2, X } from 'lucide-react'
import type { PetRow, VisitRecordRow, ZaposleniRow } from '../types'

interface EvidencijaPosjetaTabProps {
  isVet: boolean
  visits: VisitRecordRow[]
  setVisits: React.Dispatch<React.SetStateAction<VisitRecordRow[]>>
  pets: PetRow[]
  zaposleni: ZaposleniRow[]
  visitsLoading: boolean
  migrationRequired: boolean
  filterPetId: string
  setFilterPetId: (id: string) => void
  preselectedPetId: string | null
  clearPreselectedPetId: () => void
  getAuthToken: () => Promise<string | null>
}

interface VisitFormState {
  id: string | null
  pet_id: string
  performed_by: string
  summary: string
  findings: string
  recommendation: string
  next_check_date: string
}

const EMPTY_VISIT_FORM: VisitFormState = {
  id: null,
  pet_id: '',
  performed_by: '',
  summary: '',
  findings: '',
  recommendation: '',
  next_check_date: '',
}

function formatDateRs(raw: string | null | undefined): string {
  if (!raw) return '—'
  const d = new Date(raw)
  if (Number.isNaN(d.getTime())) return raw
  return d.toLocaleDateString('sr-Latn-BA', { day: '2-digit', month: '2-digit', year: 'numeric' })
}

export default function EvidencijaPosjetaTab({
  isVet,
  visits,
  setVisits,
  pets,
  zaposleni,
  visitsLoading,
  migrationRequired,
  filterPetId,
  setFilterPetId,
  preselectedPetId,
  clearPreselectedPetId,
  getAuthToken,
}: EvidencijaPosjetaTabProps) {
  const [search, setSearch] = useState('')
  const [modalOpen, setModalOpen] = useState(Boolean(preselectedPetId))
  const [form, setForm] = useState<VisitFormState>(() => ({
    ...EMPTY_VISIT_FORM,
    pet_id: preselectedPetId || '',
  }))
  const [saving, setSaving] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null)
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const [statusNotice, setStatusNotice] = useState('')

  React.useEffect(() => {
    if (preselectedPetId) {
      setForm({ ...EMPTY_VISIT_FORM, pet_id: preselectedPetId })
      setErrorMsg('')
      setModalOpen(true)
      clearPreselectedPetId()
    }
  }, [preselectedPetId, clearPreselectedPetId])

  const filteredVisits = useMemo(() => {
    const q = search.trim().toLowerCase()
    return visits.filter((v) => {
      if (filterPetId && v.pet_id !== filterPetId) return false
      if (!q) return true
      const hay = [
        v.summary,
        v.findings || '',
        v.recommendation || '',
        v.pets?.name || '',
        v.zaposleni?.ime || '',
      ]
        .join(' ')
        .toLowerCase()
      return hay.includes(q)
    })
  }, [visits, filterPetId, search])

  const openCreateModal = () => {
    setForm({ ...EMPTY_VISIT_FORM, pet_id: filterPetId || '' })
    setErrorMsg('')
    setModalOpen(true)
  }

  const openEditModal = (visit: VisitRecordRow) => {
    setForm({
      id: visit.id,
      pet_id: visit.pet_id || '',
      performed_by: visit.performed_by || '',
      summary: visit.summary,
      findings: visit.findings || '',
      recommendation: visit.recommendation || '',
      next_check_date: visit.next_check_date || '',
    })
    setErrorMsg('')
    setModalOpen(true)
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    setErrorMsg('')
    const summary = form.summary.trim()
    if (summary.length < 2) {
      setErrorMsg('Unesite naziv zahvata ili posjete.')
      return
    }
    setSaving(true)
    try {
      const token = await getAuthToken()
      if (!token) {
        setErrorMsg('Sesija je istekla. Prijavite se ponovo.')
        return
      }
      const method = form.id ? 'PATCH' : 'POST'
      const res = await fetch('/api/salon/visits', {
        method,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          ...(form.id ? { id: form.id } : {}),
          pet_id: form.pet_id || null,
          performed_by: form.performed_by || null,
          summary,
          findings: form.findings.trim() || null,
          recommendation: form.recommendation.trim() || null,
          next_check_date: form.next_check_date.trim() || null,
        }),
      })
      const json = await res.json()
      if (!res.ok || !json.visit) {
        setErrorMsg(json.error || 'Čuvanje posjete nije uspjelo.')
        return
      }
      const savedVisit = json.visit as VisitRecordRow
      setVisits((prev) =>
        form.id ? prev.map((v) => (v.id === savedVisit.id ? savedVisit : v)) : [savedVisit, ...prev],
      )
      setModalOpen(false)
      setStatusNotice(form.id ? 'Zapis posjete je ažuriran.' : 'Nova posjeta je evidentirana.')
      window.setTimeout(() => setStatusNotice(''), 3000)
    } catch {
      setErrorMsg('Mrežna greška pri čuvanju posjete.')
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async (visit: VisitRecordRow) => {
    setDeletingId(visit.id)
    try {
      const token = await getAuthToken()
      if (!token) return
      const res = await fetch(`/api/salon/visits?id=${encodeURIComponent(visit.id)}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      })
      if (res.ok) {
        setVisits((prev) => prev.filter((v) => v.id !== visit.id))
        setConfirmDeleteId(null)
        setStatusNotice('Zapis posjete je uklonjen.')
        window.setTimeout(() => setStatusNotice(''), 2500)
      }
    } finally {
      setDeletingId(null)
    }
  }

  return (
    <div className="space-y-4">
      {statusNotice ? (
        <div className="flex items-center gap-2 px-4 py-3 rounded-xl bg-emerald-500/10 border border-emerald-500/25 text-xs sm:text-sm text-emerald-400">
          <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>{statusNotice}</span>
        </div>
      ) : null}

      {migrationRequired ? (
        <div className="flex items-start gap-3 px-4 py-3.5 rounded-xl bg-amber-500/10 border border-amber-500/25 text-xs sm:text-sm text-amber-200">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-400" aria-hidden="true" />
          <span>
            Za trajno čuvanje evidencije posjeta pokrenite SQL migraciju{' '}
            <code className="text-[#D4AF37]">2026-12-13_korak_a_comprehensive.sql</code> u Supabase SQL Editoru.
          </span>
        </div>
      ) : null}

      <div className="bg-[#111111] border border-white/[0.08] rounded-xl overflow-hidden">
        <div className="px-4 py-4 sm:px-6 border-b border-white/[0.08] flex flex-col xl:flex-row xl:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-[#f5f0e8]">
              {isVet ? 'Evidencija posjeta i medicinski nalazi' : 'Evidencija posjeta i tretmana'}
            </h2>
            <p className="text-xs text-[#f5f0e8]/55 mt-0.5">
              {isVet
                ? 'Unos urađenog zahvata, kliničkog nalaza, terapije i datuma sljedeće kontrole.'
                : 'Unos urađenog tretmana, zabilješki o dlaci ili ponašanju i preporučenog termina sljedećeg šišanja.'}
            </p>
          </div>
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
            {pets.length > 0 ? (
              <select
                value={filterPetId}
                onChange={(e) => setFilterPetId(e.target.value)}
                aria-label="Filtriraj po ljubimcu"
                className="min-h-[40px] px-3 py-1.5 rounded-lg bg-[#0B0B0B] border border-white/[0.1] text-xs text-[#f5f0e8] focus:border-[#D4AF37]/60 focus:outline-none"
              >
                <option value="">Svi ljubimci</option>
                {pets.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            ) : null}
            <div className="relative flex-1 sm:w-56">
              <Search
                className="w-3.5 h-3.5 text-[#f5f0e8]/40 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Pretraga nalaza ili zahvata…"
                className="w-full min-h-[40px] pl-8 pr-3 py-1.5 rounded-lg bg-[#0B0B0B] border border-white/[0.1] text-xs text-[#f5f0e8] placeholder:text-[#f5f0e8]/35 focus:border-[#D4AF37]/60 focus:outline-none"
              />
            </div>
            <button
              type="button"
              onClick={openCreateModal}
              className="min-h-[40px] inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-[#D4AF37] hover:bg-[#E8C95A] text-[#080808] transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              {isVet ? 'Nova posjeta / Nalaz' : 'Nova posjeta / Tretman'}
            </button>
          </div>
        </div>

        {visitsLoading ? (
          <div className="px-6 py-10 text-center text-xs text-[#f5f0e8]/50">Učitavanje posjeta…</div>
        ) : filteredVisits.length === 0 ? (
          <div className="px-6 py-12 text-center space-y-3">
            <p className="text-sm text-[#f5f0e8]/65">
              {filterPetId || search.trim()
                ? 'Nema evidentiranih posjeta za zadati filter.'
                : 'Još uvijek nema evidentiranih posjeta.'}
            </p>
            <button
              type="button"
              onClick={openCreateModal}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-[#D4AF37] hover:bg-[#E8C95A] text-[#080808] transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              Evidentiraj prvu posjetu
            </button>
          </div>
        ) : (
          <div className="divide-y divide-white/[0.06]">
            {filteredVisits.map((v) => (
              <div key={v.id} className="px-4 py-4 sm:px-6 space-y-2 hover:bg-white/[0.015] transition-colors">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <div className="text-sm font-semibold text-[#D4AF37]">
                    {v.pets?.name || 'Opšti zapis'} —{' '}
                    <span className="text-[#f5f0e8]">{v.summary}</span>
                  </div>
                  <div className="flex items-center gap-3">
                    {v.zaposleni?.ime ? (
                      <span className="text-xs text-[#f5f0e8]/55">{v.zaposleni.ime}</span>
                    ) : null}
                    <span className="text-xs font-mono text-[#f5f0e8]/50 tabular-nums">
                      {formatDateRs(v.created_at)}
                    </span>
                  </div>
                </div>

                {v.findings ? (
                  <p className="text-sm text-[#f5f0e8]/75 m-0">
                    <span className="text-[#f5f0e8]/50">{isVet ? 'Nalaz:' : 'Zabilješka:'}</span> {v.findings}
                  </p>
                ) : null}

                {v.recommendation ? (
                  <p className="text-sm text-[#f5f0e8]/75 m-0">
                    <span className="text-[#f5f0e8]/50">{isVet ? 'Preporuka:' : 'Njega kod kuće:'}</span>{' '}
                    {v.recommendation}
                  </p>
                ) : null}

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <div>
                    {v.next_check_date ? (
                      <span className="text-xs font-medium text-emerald-400 tabular-nums">
                        {isVet ? 'Sljedeća kontrola:' : 'Preporučeno sljedeće šišanje:'}{' '}
                        {formatDateRs(v.next_check_date)}
                      </span>
                    ) : null}
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => openEditModal(v)}
                      className="min-h-[34px] inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-white/[0.12] text-xs text-[#f5f0e8]/75 hover:text-[#f5f0e8] hover:border-white/[0.25] cursor-pointer"
                    >
                      <Pencil className="w-3 h-3" aria-hidden="true" />
                      Uredi
                    </button>
                    {confirmDeleteId === v.id ? (
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={deletingId === v.id}
                          onClick={() => void handleDelete(v)}
                          className="min-h-[34px] px-2.5 py-1 rounded-lg text-xs font-medium bg-red-500/20 border border-red-500/40 text-red-300 cursor-pointer"
                        >
                          {deletingId === v.id ? 'Brišem…' : 'Potvrdi'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="min-h-[34px] px-2 py-1 rounded-lg text-xs border border-white/[0.12] text-[#f5f0e8]/70 cursor-pointer"
                        >
                          Otkaži
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(v.id)}
                        aria-label="Obriši posjetu"
                        className="min-h-[34px] min-w-[34px] inline-flex items-center justify-center rounded-lg border border-white/[0.12] text-[#f5f0e8]/55 hover:text-red-400 hover:border-red-500/35 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {modalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget && !saving) setModalOpen(false)
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="visit-modal-title"
            className="w-full max-w-lg bg-[#111111] border border-white/[0.12] rounded-2xl p-5 sm:p-6 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between gap-3 mb-4">
              <h3 id="visit-modal-title" className="text-base font-semibold text-[#f5f0e8]">
                {form.id ? 'Uredi posjetu' : isVet ? 'Nova posjeta / Medicinski nalaz' : 'Nova posjeta / Tretman'}
              </h3>
              <button
                type="button"
                disabled={saving}
                onClick={() => setModalOpen(false)}
                aria-label="Zatvori"
                className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-lg border border-white/[0.12] text-[#f5f0e8]/70 hover:text-[#f5f0e8] cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            {errorMsg ? (
              <div className="mb-4 px-3.5 py-2.5 rounded-lg bg-red-500/10 border border-red-500/30 text-xs text-red-300">
                {errorMsg}
              </div>
            ) : null}

            <form onSubmit={(e) => void handleSave(e)} className="space-y-3.5">
              {!form.id ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-medium text-[#f5f0e8]/60 mb-1">
                      Ljubimac / pacijent
                    </label>
                    <select
                      value={form.pet_id}
                      onChange={(e) => setForm((f) => ({ ...f, pet_id: e.target.value }))}
                      className="w-full px-3 py-2.5 rounded-lg bg-[#0B0B0B] border border-white/[0.12] text-sm text-[#f5f0e8] focus:border-[#D4AF37]/60 focus:outline-none"
                    >
                      <option value="">Opšti zapis (bez kartona)</option>
                      {pets.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}{p.breed ? ` (${p.breed})` : ''}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-[#f5f0e8]/60 mb-1">
                      {isVet ? 'Veterinar / osoblje' : 'Grumer / osoblje'}
                    </label>
                    <select
                      value={form.performed_by}
                      onChange={(e) => setForm((f) => ({ ...f, performed_by: e.target.value }))}
                      className="w-full px-3 py-2.5 rounded-lg bg-[#0B0B0B] border border-white/[0.12] text-sm text-[#f5f0e8] focus:border-[#D4AF37]/60 focus:outline-none"
                    >
                      <option value="">Nije odabrano</option>
                      {zaposleni
                        .filter((z) => z.aktivan !== false)
                        .map((z) => (
                          <option key={z.id} value={z.id}>
                            {z.ime}
                          </option>
                        ))}
                    </select>
                  </div>
                </div>
              ) : null}

              <div>
                <label className="block text-[11px] font-medium text-[#f5f0e8]/60 mb-1">
                  {isVet ? 'Zahvat / pregled / vakcina *' : 'Urađeni tretman *'}
                </label>
                <input
                  type="text"
                  required
                  value={form.summary}
                  onChange={(e) => setForm((f) => ({ ...f, summary: e.target.value }))}
                  placeholder={
                    isVet
                      ? 'Npr. Godišnja vakcinacija protiv bjesnila'
                      : 'Npr. Higijensko šišanje i čišćenje ušiju'
                  }
                  className="w-full px-3 py-2.5 rounded-lg bg-[#0B0B0B] border border-white/[0.12] text-sm text-[#f5f0e8] focus:border-[#D4AF37]/60 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-[11px] font-medium text-[#f5f0e8]/60 mb-1">
                  {isVet ? 'Klinički nalaz' : 'Zabilješka sa tretmana'}
                </label>
                <textarea
                  rows={3}
                  value={form.findings}
                  onChange={(e) => setForm((f) => ({ ...f, findings: e.target.value }))}
                  placeholder={
                    isVet
                      ? 'Npr. Uredan nalaz, temperatura normalna, limfni čvorovi mirni.'
                      : 'Npr. Dlaka bez čvorova, blaga suhoća kože na leđima.'
                  }
                  className="w-full px-3 py-2.5 rounded-lg bg-[#0B0B0B] border border-white/[0.12] text-sm text-[#f5f0e8] focus:border-[#D4AF37]/60 focus:outline-none resize-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-medium text-[#f5f0e8]/60 mb-1">
                    {isVet ? 'Preporuka / terapija' : 'Preporuka za njegu'}
                  </label>
                  <input
                    type="text"
                    value={form.recommendation}
                    onChange={(e) => setForm((f) => ({ ...f, recommendation: e.target.value }))}
                    placeholder={isVet ? 'Npr. Kapi Oti-Free 5 dana' : 'Npr. Četkanje 2x sedmično'}
                    className="w-full px-3 py-2.5 rounded-lg bg-[#0B0B0B] border border-white/[0.12] text-sm text-[#f5f0e8] focus:border-[#D4AF37]/60 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-[#f5f0e8]/60 mb-1">
                    {isVet ? 'Sljedeća kontrola / vakcina' : 'Preporučeno sljedeće šišanje'}
                  </label>
                  <input
                    type="date"
                    value={form.next_check_date}
                    onChange={(e) => setForm((f) => ({ ...f, next_check_date: e.target.value }))}
                    className="w-full px-3 py-2.5 rounded-lg bg-[#0B0B0B] border border-white/[0.12] text-sm text-[#f5f0e8] focus:border-[#D4AF37]/60 focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => setModalOpen(false)}
                  className="min-h-[40px] px-4 py-2 rounded-lg text-xs font-medium border border-white/[0.14] text-[#f5f0e8]/80 hover:text-[#f5f0e8] cursor-pointer"
                >
                  Odustani
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="min-h-[40px] px-5 py-2 rounded-lg text-xs font-semibold bg-[#D4AF37] hover:bg-[#E8C95A] text-[#080808] transition-colors cursor-pointer disabled:opacity-60"
                >
                  {saving ? 'Čuvanje…' : form.id ? 'Sačuvaj izmjene' : 'Evidentiraj posjetu'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
