'use client'

import React, { useMemo, useState } from 'react'
import { AlertTriangle, Check, ClipboardPlus, Download, Pencil, Plus, Search, Trash2, X } from 'lucide-react'
import type { PetRow, VisitRecordRow } from '../types'

interface KartoniLjubimacaTabProps {
  isVet: boolean
  pets: PetRow[]
  setPets: React.Dispatch<React.SetStateAction<PetRow[]>>
  visits: VisitRecordRow[]
  petsLoading: boolean
  migrationRequired: boolean
  getAuthToken: () => Promise<string | null>
  onOpenVisitsForPet: (petId: string) => void
  onCreateVisitForPet: (petId: string) => void
}

const SPECIES_LABELS: Record<string, string> = {
  pas: 'Pas',
  macka: 'Mačka',
  ostalo: 'Ostalo',
  kosa: 'Kosa',
  koza: 'Koža',
  tretman: 'Tretman',
}

interface PetFormState {
  id: string | null
  name: string
  species: 'pas' | 'macka' | 'ostalo'
  breed: string
  weight_kg: string
  allergies_behavior: string
  owner_name: string
  owner_phone: string
}

const EMPTY_PET_FORM: PetFormState = {
  id: null,
  name: '',
  species: 'pas',
  breed: '',
  weight_kg: '',
  allergies_behavior: '',
  owner_name: '',
  owner_phone: '',
}

export default function KartoniLjubimacaTab({
  isVet,
  pets,
  setPets,
  visits,
  petsLoading,
  migrationRequired,
  getAuthToken,
  onOpenVisitsForPet,
  onCreateVisitForPet,
}: KartoniLjubimacaTabProps) {
  const [search, setSearch] = useState('')
  const [modalOpen, setModalOpen] = useState(false)
  const [form, setForm] = useState<PetFormState>(EMPTY_PET_FORM)
  const [saving, setSaving] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null)
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const [statusNotice, setStatusNotice] = useState('')

  const filteredPets = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return pets
    return pets.filter((p) => {
      const hay = [
        p.name,
        p.breed || '',
        SPECIES_LABELS[p.species] || p.species,
        p.allergies_behavior || '',
        p.salon_clients?.ime || '',
        p.salon_clients?.telefon || '',
      ]
        .join(' ')
        .toLowerCase()
      return hay.includes(q)
    })
  }, [pets, search])

  const visitCountByPet = useMemo(() => {
    const map = new Map<string, number>()
    for (const v of visits) {
      if (v.pet_id) map.set(v.pet_id, (map.get(v.pet_id) || 0) + 1)
    }
    return map
  }, [visits])

  const openCreateModal = () => {
    setForm(EMPTY_PET_FORM)
    setErrorMsg('')
    setModalOpen(true)
  }

  const openEditModal = (pet: PetRow) => {
    setForm({
      id: pet.id,
      name: pet.name,
      species: pet.species === 'macka' || pet.species === 'ostalo' ? pet.species : 'pas',
      breed: pet.breed || '',
      weight_kg: pet.weight_kg !== null && pet.weight_kg !== undefined ? String(pet.weight_kg) : '',
      allergies_behavior: pet.allergies_behavior || '',
      owner_name: pet.salon_clients?.ime || '',
      owner_phone: pet.salon_clients?.telefon || '',
    })
    setErrorMsg('')
    setModalOpen(true)
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    setErrorMsg('')
    const name = form.name.trim()
    if (!name) {
      setErrorMsg('Unesite ime ljubimca.')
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
      const res = await fetch('/api/salon/pets', {
        method,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          ...(form.id ? { id: form.id } : {}),
          name,
          species: form.species,
          breed: form.breed.trim() || null,
          weight_kg: form.weight_kg.trim() ? Number(form.weight_kg.replace(',', '.')) : null,
          allergies_behavior: form.allergies_behavior.trim() || null,
          owner_name: form.owner_name.trim() || null,
          owner_phone: form.owner_phone.trim() || null,
        }),
      })
      const json = await res.json()
      if (!res.ok || !json.pet) {
        setErrorMsg(json.error || 'Čuvanje kartona nije uspjelo.')
        return
      }
      const savedPet = json.pet as PetRow
      setPets((prev) =>
        form.id ? prev.map((p) => (p.id === savedPet.id ? savedPet : p)) : [savedPet, ...prev],
      )
      setModalOpen(false)
      setStatusNotice(form.id ? `Karton za ${savedPet.name} je ažuriran.` : `Kreiran karton za ${savedPet.name}.`)
      window.setTimeout(() => setStatusNotice(''), 3000)
    } catch {
      setErrorMsg('Mrežna greška pri čuvanju kartona.')
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async (pet: PetRow) => {
    setDeletingId(pet.id)
    try {
      const token = await getAuthToken()
      if (!token) return
      const res = await fetch(`/api/salon/pets?id=${encodeURIComponent(pet.id)}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      })
      if (res.ok) {
        setPets((prev) => prev.filter((p) => p.id !== pet.id))
        setConfirmDeleteId(null)
        setStatusNotice(`Karton za ${pet.name} je arhiviran.`)
        window.setTimeout(() => setStatusNotice(''), 2800)
      }
    } finally {
      setDeletingId(null)
    }
  }

  const handleExportJson = (pet: PetRow) => {
    const petVisits = visits.filter((v) => v.pet_id === pet.id)
    const payload = {
      karton: {
        id: pet.id,
        ime: pet.name,
        vrsta: SPECIES_LABELS[pet.species] || pet.species,
        rasa: pet.breed,
        kilaza_kg: pet.weight_kg,
        alergije_ponasanje: pet.allergies_behavior,
        vlasnik: pet.salon_clients || null,
      },
      posjete: petVisits.map((v) => ({
        datum: v.created_at,
        zahvat: v.summary,
        nalaz: v.findings,
        preporuka: v.recommendation,
        sljedeca_kontrola: v.next_check_date,
      })),
    }
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `karton-${pet.name.toLowerCase().replace(/[^a-z0-9]+/gi, '-')}.json`
    a.click()
    URL.revokeObjectURL(url)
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
            Za trajno čuvanje kartona ljubimaca pokrenite SQL migraciju{' '}
            <code className="text-[#D4AF37]">2026-12-13_korak_a_comprehensive.sql</code> u Supabase SQL Editoru.
          </span>
        </div>
      ) : null}

      <div className="bg-[#111111] border border-white/[0.08] rounded-xl overflow-hidden">
        <div className="px-4 py-4 sm:px-6 border-b border-white/[0.08] flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-[#f5f0e8]">
              {isVet ? 'Kartoni kućnih ljubimaca i pacijenata' : 'Kartoni kućnih ljubimaca'}
            </h2>
            <p className="text-xs text-[#f5f0e8]/55 mt-0.5 max-w-2xl">
              {isVet
                ? 'Vrsta, rasa, trenutna kilaža, alergije na lijekove, podaci vlasnika i kompletna istorija posjeta.'
                : 'Vrsta, rasa, kilaža, napomene o ponašanju ili osjetljivosti dlake i podaci vlasnika.'}
            </p>
          </div>
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
            <div className="relative flex-1 sm:w-64">
              <Search
                className="w-3.5 h-3.5 text-[#f5f0e8]/40 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Pretraži ljubimca, rasu, vlasnika…"
                className="w-full min-h-[40px] pl-8 pr-3 py-1.5 rounded-lg bg-[#0B0B0B] border border-white/[0.1] text-xs text-[#f5f0e8] placeholder:text-[#f5f0e8]/35 focus:border-[#D4AF37]/60 focus:outline-none"
              />
            </div>
            <button
              type="button"
              onClick={openCreateModal}
              className="min-h-[40px] inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-[#D4AF37] hover:bg-[#E8C95A] text-[#080808] transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              Novi karton
            </button>
          </div>
        </div>

        {petsLoading ? (
          <div className="px-6 py-10 text-center text-xs text-[#f5f0e8]/50">Učitavanje kartona…</div>
        ) : filteredPets.length === 0 ? (
          <div className="px-6 py-12 text-center space-y-3">
            <p className="text-sm text-[#f5f0e8]/65">
              {search.trim()
                ? 'Nema kartona koji odgovaraju vašoj pretrazi.'
                : 'Još uvijek nemate upisanih kartona ljubimaca.'}
            </p>
            {!search.trim() ? (
              <button
                type="button"
                onClick={openCreateModal}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-[#D4AF37] hover:bg-[#E8C95A] text-[#080808] transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                Dodaj prvi karton
              </button>
            ) : null}
          </div>
        ) : (
          <div className="divide-y divide-white/[0.06]">
            {filteredPets.map((pet) => {
              const count = visitCountByPet.get(pet.id) || 0
              const speciesLabel = SPECIES_LABELS[pet.species] || pet.species
              const metaParts = [
                speciesLabel,
                pet.breed || null,
                pet.weight_kg !== null && pet.weight_kg !== undefined ? `${pet.weight_kg} kg` : null,
              ].filter(Boolean)

              return (
                <div
                  key={pet.id}
                  className="px-4 py-4 sm:px-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4 hover:bg-white/[0.02] transition-colors"
                >
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex flex-wrap items-baseline gap-2">
                      <span className="text-base font-semibold text-[#D4AF37]">{pet.name}</span>
                      <span className="text-xs text-[#f5f0e8]/55 tabular-nums">
                        {metaParts.join(' · ')}
                      </span>
                    </div>

                    {pet.salon_clients ? (
                      <div className="text-sm text-[#f5f0e8]/85">
                        Vlasnik: <span className="font-medium text-[#f5f0e8]">{pet.salon_clients.ime}</span>
                        {pet.salon_clients.telefon ? (
                          <span className="text-xs text-[#f5f0e8]/55 tabular-nums"> · {pet.salon_clients.telefon}</span>
                        ) : null}
                      </div>
                    ) : (
                      <div className="text-xs text-[#f5f0e8]/45">Vlasnik nije povezan</div>
                    )}

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs pt-0.5">
                      {pet.allergies_behavior ? (
                        <span className="inline-flex items-center gap-1.5 text-red-400">
                          <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          {pet.allergies_behavior}
                        </span>
                      ) : (
                        <span className="text-[#f5f0e8]/45">Nema upisanih alergija ni posebnih napomena</span>
                      )}
                      <span className="text-[#f5f0e8]/55 tabular-nums">
                        Evidentiranih posjeta: {count}
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => onCreateVisitForPet(pet.id)}
                      className="min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-white/[0.14] text-[#f5f0e8]/85 hover:border-[#D4AF37]/50 hover:text-[#D4AF37] transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <ClipboardPlus className="w-3.5 h-3.5" aria-hidden="true" />
                      Dodaj posjetu
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenVisitsForPet(pet.id)}
                      className="min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#D4AF37] hover:bg-[#E8C95A] text-[#080808] transition-colors cursor-pointer whitespace-nowrap"
                    >
                      Istorija ({count})
                    </button>
                    <button
                      type="button"
                      onClick={() => openEditModal(pet)}
                      title="Uredi karton"
                      aria-label={`Uredi karton za ${pet.name}`}
                      className="min-h-[38px] min-w-[38px] inline-flex items-center justify-center rounded-lg border border-white/[0.12] text-[#f5f0e8]/70 hover:text-[#f5f0e8] hover:border-white/[0.25] transition-colors cursor-pointer"
                    >
                      <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleExportJson(pet)}
                      title="Izvoz kartona (JSON)"
                      aria-label={`Izvezi karton za ${pet.name}`}
                      className="min-h-[38px] min-w-[38px] inline-flex items-center justify-center rounded-lg border border-white/[0.12] text-[#f5f0e8]/70 hover:text-[#f5f0e8] hover:border-white/[0.25] transition-colors cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                    {confirmDeleteId === pet.id ? (
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={deletingId === pet.id}
                          onClick={() => void handleDelete(pet)}
                          className="min-h-[38px] px-2.5 py-1.5 rounded-lg text-xs font-medium bg-red-500/20 border border-red-500/40 text-red-300 hover:bg-red-500/30 cursor-pointer whitespace-nowrap"
                        >
                          {deletingId === pet.id ? 'Brišem…' : 'Potvrdi'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="min-h-[38px] px-2.5 py-1.5 rounded-lg text-xs border border-white/[0.12] text-[#f5f0e8]/70 cursor-pointer"
                        >
                          Otkaži
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(pet.id)}
                        title="Arhiviraj karton"
                        aria-label={`Ukloni karton za ${pet.name}`}
                        className="min-h-[38px] min-w-[38px] inline-flex items-center justify-center rounded-lg border border-white/[0.12] text-[#f5f0e8]/55 hover:text-red-400 hover:border-red-500/35 transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                </div>
              )
            })}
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
            aria-labelledby="pet-modal-title"
            className="w-full max-w-lg bg-[#111111] border border-white/[0.12] rounded-2xl p-5 sm:p-6 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between gap-3 mb-4">
              <h3 id="pet-modal-title" className="text-base font-semibold text-[#f5f0e8]">
                {form.id ? 'Uredi karton ljubimca' : 'Novi karton ljubimca'}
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
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-medium text-[#f5f0e8]/60 mb-1">
                    Ime ljubimca *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.name}
                    onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                    placeholder="Npr. Rex, Maza, Bobi"
                    className="w-full px-3 py-2.5 rounded-lg bg-[#0B0B0B] border border-white/[0.12] text-sm text-[#f5f0e8] focus:border-[#D4AF37]/60 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-[#f5f0e8]/60 mb-1">
                    Vrsta *
                  </label>
                  <select
                    value={form.species}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, species: e.target.value as 'pas' | 'macka' | 'ostalo' }))
                    }
                    className="w-full px-3 py-2.5 rounded-lg bg-[#0B0B0B] border border-white/[0.12] text-sm text-[#f5f0e8] focus:border-[#D4AF37]/60 focus:outline-none"
                  >
                    <option value="pas">Pas</option>
                    <option value="macka">Mačka</option>
                    <option value="ostalo">Ostalo</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-medium text-[#f5f0e8]/60 mb-1">
                    Rasa
                  </label>
                  <input
                    type="text"
                    value={form.breed}
                    onChange={(e) => setForm((f) => ({ ...f, breed: e.target.value }))}
                    placeholder="Npr. Njemački ovčar, Pudlica"
                    className="w-full px-3 py-2.5 rounded-lg bg-[#0B0B0B] border border-white/[0.12] text-sm text-[#f5f0e8] focus:border-[#D4AF37]/60 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-[#f5f0e8]/60 mb-1">
                    Kilaža (kg)
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    min="0"
                    max="500"
                    value={form.weight_kg}
                    onChange={(e) => setForm((f) => ({ ...f, weight_kg: e.target.value }))}
                    placeholder="Npr. 12.5"
                    className="w-full px-3 py-2.5 rounded-lg bg-[#0B0B0B] border border-white/[0.12] text-sm text-[#f5f0e8] focus:border-[#D4AF37]/60 focus:outline-none tabular-nums"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-medium text-[#f5f0e8]/60 mb-1">
                    Ime vlasnika
                  </label>
                  <input
                    type="text"
                    value={form.owner_name}
                    onChange={(e) => setForm((f) => ({ ...f, owner_name: e.target.value }))}
                    placeholder="Npr. Marko Petrović"
                    className="w-full px-3 py-2.5 rounded-lg bg-[#0B0B0B] border border-white/[0.12] text-sm text-[#f5f0e8] focus:border-[#D4AF37]/60 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-[#f5f0e8]/60 mb-1">
                    Telefon vlasnika
                  </label>
                  <input
                    type="tel"
                    value={form.owner_phone}
                    onChange={(e) => setForm((f) => ({ ...f, owner_phone: e.target.value }))}
                    placeholder="+387 65 000 000"
                    className="w-full px-3 py-2.5 rounded-lg bg-[#0B0B0B] border border-white/[0.12] text-sm text-[#f5f0e8] focus:border-[#D4AF37]/60 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-[#f5f0e8]/60 mb-1">
                  {isVet ? 'Alergije, hronična stanja i ponašanje' : 'Alergije, tip dlake i ponašanje'}
                </label>
                <textarea
                  rows={3}
                  value={form.allergies_behavior}
                  onChange={(e) => setForm((f) => ({ ...f, allergies_behavior: e.target.value }))}
                  placeholder={
                    isVet
                      ? 'Npr. Alergičan na penicilin. Miran pri pregledu.'
                      : 'Npr. Osjetljive šape pri sušenju, ne voli mašinicu oko ušiju.'
                  }
                  className="w-full px-3 py-2.5 rounded-lg bg-[#0B0B0B] border border-white/[0.12] text-sm text-[#f5f0e8] focus:border-[#D4AF37]/60 focus:outline-none resize-none"
                />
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
                  {saving ? 'Čuvanje…' : form.id ? 'Sačuvaj izmjene' : 'Sačuvaj karton'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
