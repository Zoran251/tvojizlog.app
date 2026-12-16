'use client'

import React, { useMemo } from 'react'
import { AlertTriangle, ArrowRight, Check, ClipboardPlus, Plus } from 'lucide-react'
import { formatVremeBelgrad } from '@/lib/termin-belgrade-vreme'
import type {
  LagerRow,
  PetRow,
  RecenzijaRow,
  TerminRow,
  VisitRecordRow,
} from '../types'

interface VetGrumerPregledProps {
  isVet: boolean
  todayLabel: string
  danasnjiTermini: TerminRow[]
  pets: PetRow[]
  visits: VisitRecordRow[]
  lager: LagerRow[]
  recenzije: RecenzijaRow[]
  prosjecnaOcjena: string
  rucniTerminUspjeh: string
  terminiPotvrdaGreska: string
  onOpenRucniTermin: () => void
  onOpenCalendar: () => void
  onNavigateTab: (tabId: string) => void
  onPotvrdiTermin: (id: string) => void
  onCreateVisitForPet: (petId: string) => void
}

const SPECIES_LABELS: Record<string, string> = {
  pas: 'Pas',
  macka: 'Mačka',
  ostalo: 'Ljubimac',
}

function normalizePhone(raw: string | null | undefined): string {
  return (raw || '').replace(/\D/g, '')
}

function formatStatusLabel(status: string | null | undefined): string {
  const s = (status || '').toLowerCase()
  if (s === 'potvrđen' || s === 'potvrdjen') return 'Potvrđen'
  if (s === 'otkazan') return 'Otkazan'
  if (s === 'nije_dosao') return 'Nije došao'
  return 'Na čekanju'
}

function getStatusClass(status: string | null | undefined): string {
  const s = (status || '').toLowerCase()
  if (s === 'potvrđen' || s === 'potvrdjen') return 'text-emerald-400'
  if (s === 'otkazan' || s === 'nije_dosao') return 'text-red-400'
  return 'text-[#D4AF37]'
}

export default function VetGrumerPregled({
  isVet,
  todayLabel,
  danasnjiTermini,
  pets,
  visits,
  lager,
  recenzije,
  prosjecnaOcjena,
  rucniTerminUspjeh,
  terminiPotvrdaGreska,
  onOpenRucniTermin,
  onOpenCalendar,
  onNavigateTab,
  onPotvrdiTermin,
  onCreateVisitForPet,
}: VetGrumerPregledProps) {
  const petById = useMemo(() => {
    return new Map(pets.map((p) => [p.id, p]))
  }, [pets])

  const petByOwnerPhone = useMemo(() => {
    const map = new Map<string, PetRow[]>()
    for (const p of pets) {
      const phone = normalizePhone(p.salon_clients?.telefon)
      if (!phone) continue
      const list = map.get(phone) || []
      list.push(p)
      map.set(phone, list)
    }
    return map
  }, [pets])

  const pendingTodayCount = useMemo(
    () =>
      danasnjiTermini.filter(
        (t) => t.status !== 'potvrđen' && t.status !== 'otkazan' && t.status !== 'nije_dosao',
      ).length,
    [danasnjiTermini],
  )

  const upcomingControlsCount = useMemo(() => {
    const todayIso = new Date().toISOString().slice(0, 10)
    return visits.filter((v) => v.next_check_date && v.next_check_date >= todayIso).length
  }, [visits])

  const petsWithAlertsCount = useMemo(
    () => pets.filter((p) => Boolean(p.allergies_behavior && p.allergies_behavior.trim())).length,
    [pets],
  )

  const lowStockItems = useMemo(
    () => lager.filter((item) => Number(item.kolicina) <= Number(item.minimum)),
    [lager],
  )

  const statsList = [
    {
      label: isVet ? 'Pregleda danas' : 'Tretmana danas',
      value: String(danasnjiTermini.length),
      meta:
        pendingTodayCount > 0
          ? `${pendingTodayCount} na čekanju potvrde`
          : danasnjiTermini.length > 0
            ? 'Svi termini potvrđeni'
            : 'Slobodan raspored danas',
      onClick: onOpenCalendar,
    },
    {
      label: 'Kartona ljubimaca',
      value: String(pets.length),
      meta:
        petsWithAlertsCount > 0
          ? `${petsWithAlertsCount} sa napomenom / alergijom`
          : 'Aktivni kartoni',
      onClick: () => onNavigateTab('kartoni'),
    },
    {
      label: isVet ? 'Evidentiranih posjeta' : 'Istorija tretmana',
      value: String(visits.length),
      meta:
        upcomingControlsCount > 0
          ? `${upcomingControlsCount} zakazanih kontrola`
          : isVet
            ? 'Klinička evidencija'
            : 'Bilješke i termini kontrola',
      onClick: () => onNavigateTab('posjete'),
    },
    {
      label: 'Prosječna ocjena',
      value: prosjecnaOcjena,
      meta:
        recenzije.length > 0
          ? `Na osnovu ${recenzije.length} recenzija`
          : 'Još nema recenzija',
      onClick: () => onNavigateTab('recenzije'),
    },
  ]

  const resolvePetForTermin = (t: TerminRow): PetRow | null => {
    const explicitPetId = (t as { pet_id?: string | null }).pet_id
    if (explicitPetId && petById.has(explicitPetId)) {
      return petById.get(explicitPetId) || null
    }
    const phone = normalizePhone(t.telefon_klijenta)
    if (!phone) return null
    const matches = petByOwnerPhone.get(phone)
    if (matches && matches.length === 1) return matches[0]
    return null
  }

  return (
    <div className="space-y-5 sm:space-y-6">
      {rucniTerminUspjeh && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-xs text-emerald-300">
          <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{rucniTerminUspjeh}</span>
        </div>
      )}

      {terminiPotvrdaGreska && (
        <div className="flex items-center gap-2 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-xs text-red-300">
          <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{terminiPotvrdaGreska}</span>
        </div>
      )}

      {/* 4-column flat KPI strip */}
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-4">
        {statsList.map((s) => (
          <button
            key={s.label}
            type="button"
            onClick={s.onClick}
            className="bg-[#111111] border border-white/[0.08] hover:border-[#D4AF37]/35 rounded-xl p-4 sm:p-5 flex flex-col justify-between gap-2 sm:gap-3 text-left transition-colors cursor-pointer"
          >
            <div className="text-[11px] sm:text-xs font-medium text-[#f5f0e8]/55 leading-snug">
              {s.label}
            </div>
            <div className="text-2xl sm:text-3xl font-semibold tracking-tight text-[#f5f0e8] tabular-nums">
              {s.value}
            </div>
            <div className="text-[11px] sm:text-xs text-[#D4AF37]/90 leading-snug">
              {s.meta}
            </div>
          </button>
        ))}
      </div>

      {/* Today's schedule: card rows on mobile (<md), table on md+ */}
      <div className="bg-[#111111] border border-white/[0.08] rounded-xl overflow-hidden">
        <div className="px-4 py-4 sm:px-6 border-b border-white/[0.08] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-[#f5f0e8]">
              {isVet ? 'Današnji pacijenti i termini' : 'Današnji ljubimci i termini'}
            </h2>
            <p className="text-xs text-[#f5f0e8]/50 mt-0.5">
              Pregled termina i napomena prije dolaska · {todayLabel}
            </p>
          </div>
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onOpenRucniTermin}
              className="min-h-[40px] sm:min-h-0 inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium border border-[#D4AF37]/35 text-[#D4AF37] hover:bg-[#D4AF37]/10 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              Dodaj termin
            </button>
            <button
              type="button"
              onClick={onOpenCalendar}
              className="min-h-[40px] sm:min-h-0 inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium border border-white/[0.1] text-[#f5f0e8]/75 hover:text-[#f5f0e8] hover:border-white/25 transition-colors cursor-pointer whitespace-nowrap"
            >
              Otvori kalendar
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>

        {danasnjiTermini.length === 0 ? (
          <div className="px-6 py-10 text-center">
            <p className="text-sm text-[#f5f0e8]/55">Za danas nema zakazanih termina.</p>
            <p className="text-xs text-[#f5f0e8]/40 mt-1">
              Dodajte termin ručno ili podijelite javni izlog vlasnicima ljubimaca.
            </p>
          </div>
        ) : (
          <>
            {/* Mobile compact list (<md) */}
            <div className="md:hidden divide-y divide-white/[0.06]">
              {danasnjiTermini.map((t) => {
                const pet = resolvePetForTermin(t)
                const timeStr = formatVremeBelgrad(t.datum_vrijeme)
                const bookingNote = (t as { booking_note?: string | null; napomena?: string | null }).booking_note ||
                  (t as { napomena?: string | null }).napomena
                const isPending =
                  t.status !== 'potvrđen' && t.status !== 'otkazan' && t.status !== 'nije_dosao'

                return (
                  <div key={t.id} className="p-4 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="font-mono text-xs font-semibold text-[#D4AF37] tabular-nums shrink-0">
                          {timeStr}
                        </span>
                        <span className="text-sm font-semibold text-[#f5f0e8] truncate">
                          {t.ime_klijenta}
                        </span>
                      </div>
                      <span className={`text-xs font-medium shrink-0 ${getStatusClass(t.status)}`}>
                        {formatStatusLabel(t.status)}
                      </span>
                    </div>
                    {pet && (
                      <div className="text-xs text-[#f5f0e8]/60">
                        {pet.name}
                        {pet.breed ? ` · ${pet.breed}` : ` · ${SPECIES_LABELS[pet.species] || pet.species}`}
                        {pet.weight_kg !== null && pet.weight_kg !== undefined ? `, ${pet.weight_kg} kg` : ''}
                      </div>
                    )}
                    <div className="text-xs text-[#f5f0e8]/85">
                      {t.usluge?.naziv || 'Bez usluge'}
                      {bookingNote ? ` — ${bookingNote}` : ''}
                    </div>
                    {pet?.allergies_behavior && (
                      <div className="inline-flex items-center gap-1.5 text-xs text-red-400 pt-0.5">
                        <AlertTriangle className="w-3 h-3 shrink-0" aria-hidden="true" />
                        <span>{pet.allergies_behavior}</span>
                      </div>
                    )}
                    {(isPending || pet) && (
                      <div className="flex items-center gap-2 pt-1.5">
                        {isPending && (
                          <button
                            type="button"
                            onClick={() => onPotvrdiTermin(t.id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-medium bg-[#D4AF37] text-[#0a0a0a] hover:bg-[#c5a028] transition-colors cursor-pointer"
                          >
                            <Check className="w-3 h-3" aria-hidden="true" />
                            Potvrdi
                          </button>
                        )}
                        {pet && (
                          <button
                            type="button"
                            onClick={() => onCreateVisitForPet(pet.id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-medium border border-white/[0.12] text-[#f5f0e8]/80 hover:border-[#D4AF37]/40 hover:text-[#D4AF37] transition-colors cursor-pointer"
                          >
                            <ClipboardPlus className="w-3 h-3" aria-hidden="true" />
                            Evidentiraj posjetu
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                )
              })}
            </div>

            {/* Desktop table (md+) */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-white/[0.08] text-[11px] uppercase tracking-wider text-[#f5f0e8]/45">
                    <th className="py-3 px-5 sm:px-6 font-medium">Vrijeme</th>
                    <th className="py-3 px-4 font-medium">
                      {isVet ? 'Vlasnik / Pacijent' : 'Vlasnik / Ljubimac'}
                    </th>
                    <th className="py-3 px-4 font-medium">Usluga i napomena</th>
                    <th className="py-3 px-5 sm:px-6 font-medium text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06] text-sm">
                  {danasnjiTermini.map((t) => {
                    const pet = resolvePetForTermin(t)
                    const timeStr = formatVremeBelgrad(t.datum_vrijeme)
                    const bookingNote =
                      (t as { booking_note?: string | null; napomena?: string | null }).booking_note ||
                      (t as { napomena?: string | null }).napomena
                    const isPending =
                      t.status !== 'potvrđen' && t.status !== 'otkazan' && t.status !== 'nije_dosao'

                    return (
                      <tr key={t.id} className="hover:bg-white/[0.02] transition-colors">
                        <td className="py-3.5 px-5 sm:px-6 font-mono text-xs text-[#D4AF37] tabular-nums whitespace-nowrap align-top">
                          {timeStr}
                        </td>
                        <td className="py-3.5 px-4 align-top">
                          <div className="font-medium text-[#f5f0e8]">{t.ime_klijenta}</div>
                          {pet ? (
                            <div className="text-xs text-[#f5f0e8]/55 mt-0.5">
                              {pet.name}
                              {pet.breed
                                ? ` · ${pet.breed}`
                                : ` · ${SPECIES_LABELS[pet.species] || pet.species}`}
                              {pet.weight_kg !== null && pet.weight_kg !== undefined
                                ? `, ${pet.weight_kg} kg`
                                : ''}
                            </div>
                          ) : (
                            <div className="text-xs text-[#f5f0e8]/40 mt-0.5">
                              {t.telefon_klijenta}
                            </div>
                          )}
                        </td>
                        <td className="py-3.5 px-4 align-top">
                          <div className="text-[#f5f0e8]/85">{t.usluge?.naziv || 'Bez usluge'}</div>
                          {bookingNote && (
                            <div className="text-xs text-[#f5f0e8]/50 mt-0.5">{bookingNote}</div>
                          )}
                          {pet?.allergies_behavior && (
                            <div className="inline-flex items-center gap-1.5 text-xs text-red-400 mt-1">
                              <AlertTriangle className="w-3 h-3 shrink-0" aria-hidden="true" />
                              <span>{pet.allergies_behavior}</span>
                            </div>
                          )}
                        </td>
                        <td className="py-3.5 px-5 sm:px-6 text-right align-top whitespace-nowrap">
                          <div className="inline-flex items-center justify-end gap-2">
                            {isPending && (
                              <button
                                type="button"
                                onClick={() => onPotvrdiTermin(t.id)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-medium bg-[#D4AF37] text-[#0a0a0a] hover:bg-[#c5a028] transition-colors cursor-pointer"
                              >
                                Potvrdi
                              </button>
                            )}
                            {pet && (
                              <button
                                type="button"
                                onClick={() => onCreateVisitForPet(pet.id)}
                                title="Evidentiraj posjetu za ljubimca"
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-medium border border-white/[0.12] text-[#f5f0e8]/75 hover:border-[#D4AF37]/40 hover:text-[#D4AF37] transition-colors cursor-pointer"
                              >
                                + Nalaz
                              </button>
                            )}
                            <span className={`text-xs font-medium ${getStatusClass(t.status)}`}>
                              {formatStatusLabel(t.status)}
                            </span>
                          </div>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>

      {/* Inventory / Medication & Vaccine Alerts */}
      <div className="bg-[#111111] border border-white/[0.08] rounded-xl p-5 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-3">
          <div className="flex items-center gap-2">
            <AlertTriangle
              className={`w-4 h-4 shrink-0 ${lowStockItems.length > 0 ? 'text-amber-400' : 'text-[#D4AF37]'}`}
              aria-hidden="true"
            />
            <h3 className="text-sm font-semibold text-[#f5f0e8]">
              {isVet ? 'Stanje lijekova i vakcina' : 'Stanje preparata i opreme'}
            </h3>
          </div>
          <button
            type="button"
            onClick={() => onNavigateTab('lager')}
            className="self-start sm:self-auto text-xs text-[#D4AF37] hover:underline inline-flex items-center gap-1 cursor-pointer"
          >
            Otvori zalihe
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>

        {lowStockItems.length === 0 ? (
          <p className="text-xs text-[#f5f0e8]/55">
            Sve zalihe ({lager.length}) su iznad minimalnog praga.
          </p>
        ) : (
          <div className="space-y-2">
            {lowStockItems.map((item) => (
              <div
                key={item.id}
                className="flex items-center justify-between gap-3 rounded-lg border border-red-500/25 bg-red-500/[0.07] px-3.5 py-2.5 text-xs"
              >
                <span className="font-medium text-red-200">{item.naziv}</span>
                <span className="text-red-300 tabular-nums shrink-0">
                  Preostalo: {item.kolicina} {item.jedinica} (min: {item.minimum})
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
