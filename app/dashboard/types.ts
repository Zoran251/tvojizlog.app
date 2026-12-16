import type React from 'react'
import type { Database } from '@/lib/supabase'

export type SalonRow = Database['public']['Tables']['saloni']['Row']
export type UslugaRow = Database['public']['Tables']['usluge']['Row']
export type LagerRow = Database['public']['Tables']['lager']['Row']
export type TerminRow = Database['public']['Tables']['termini']['Row'] & {
  usluge?: { naziv: string | null } | null
}
export type CrnaListaRow = Database['public']['Tables']['kupci_crna_lista']['Row']
export type LojalnostRow = Database['public']['Tables']['lojalnost']['Row']
export type ZaposleniRow = Database['public']['Tables']['zaposleni']['Row']
export type LojalnostForm = Pick<LojalnostRow, 'aktivan' | 'tip' | 'svaki_koji' | 'vrijednost'> &
  Partial<Pick<LojalnostRow, 'id' | 'salon_id' | 'created_at'>>

export type UslugaLagerConsumption = {
  id: string
  usluga_id: string
  lager_id: string
  kolicina: number
  lager?: {
    naziv: string | null
    jedinica: string | null
  } | null
}

export type NovaUslugaLagerItem = {
  lager_id: string
  kolicina: string
}

export type SalonNotification = {
  id: string
  title: string
  body: string
  created_at: string
  appointment_id: string | null
  read_at: string | null
  tip?: string | null
}

export type RashodRow = Database['public']['Tables']['rashodi']['Row']
export type AnalitikaPeriod = 'danas' | 'sedmica' | 'mesec' | 'godina' | 'svi'
export type TerminFilter = 'danas' | 'datum' | 'buduci' | 'prosli' | 'svi'

export type SalonSlikaRow = {
  id: string
  url: string
  opis: string
  redoslijed: number
}

export type RecenzijaRow = {
  id: string
  client_id: string
  ocjena: number
  komentar: string
  odgovor: string
  odgovor_created_at: string | null
  created_at: string
  salon_clients: { ime: string } | null
}

export type PetRow = {
  id: string
  business_id: string
  client_id: string | null
  name: string
  species: 'pas' | 'macka' | 'ostalo' | 'kosa' | 'koza' | 'tretman'
  breed: string | null
  weight_kg: number | null
  allergies_behavior: string | null
  consent_id: string | null
  retention_until: string | null
  created_at: string
  updated_at: string
  salon_clients?: { id?: string; ime: string; telefon: string } | null
}

export type VisitRecordRow = {
  id: string
  business_id: string
  appointment_id: string | null
  pet_id: string | null
  client_id: string | null
  performed_by: string | null
  summary: string
  findings: string | null
  recommendation: string | null
  next_check_date: string | null
  created_at: string
  updated_at: string
  pets?: { id?: string; name: string; species?: string | null; breed?: string | null } | null
  zaposleni?: { id?: string; ime: string } | null
}

export type DashboardStyles = {
  gold: string
  goldFaint: string
  goldBorder: string
  muted: string
  text: string
  inputStyle: React.CSSProperties
  labelStyle: React.CSSProperties
  cardStyle: React.CSSProperties
  btnGold: React.CSSProperties
  btnOutline: React.CSSProperties
}
