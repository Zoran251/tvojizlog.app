-- Pilot Anketa Tvoj Izlog — tabela public.survey_responses
-- Idempotentna migracija. Preporučeno pokrenuti NAKON 2026-12-20_admin_table.sql.
-- NAPOMENA: Namjerno NE kačimo generički fn_audit_log() trigger jer bi on kopirao
-- to_jsonb(OLD) (uključujući kontakt podatke) prilikom brisanja u public.audit_log.
-- Evidencija brisanja bez ličnih podataka upisuje se iz /api/admin/ankete.

create table if not exists public.survey_responses (
  id uuid primary key default gen_random_uuid(),
  submission_id uuid not null unique,
  role text not null check (role in ('owner', 'customer')),
  answers jsonb not null default '{}'::jsonb,
  exact_monthly_price_km numeric(10, 2) check (
    exact_monthly_price_km is null
    or (exact_monthly_price_km >= 0 and exact_monthly_price_km <= 1000)
  ),
  contact_interest text not null check (
    contact_interest in ('info', 'pilot', 'none')
  ),
  salon_name text check (salon_name is null or char_length(salon_name) <= 160),
  contact_email text check (contact_email is null or char_length(contact_email) <= 200),
  contact_phone text check (contact_phone is null or char_length(contact_phone) <= 40),
  consent_contact boolean not null default false,
  consent_marketing boolean not null default false,
  consent_version text not null default '2026-12-20-v1',
  consent_timestamp timestamptz,
  consent_contact_revoked_at timestamptz,
  consent_marketing_revoked_at timestamptz,
  contact_source text not null default 'pilot_survey_web' check (
    contact_source in ('pilot_survey_web', 'pilot_survey_owner', 'pilot_survey_customer')
  ),
  contact_status text not null default 'new' check (
    contact_status in ('new', 'contacted', 'replied', 'meeting_scheduled', 'pilot_started', 'closed')
  ),
  created_at timestamptz not null default now(),

  -- Anonimnost i konzistentnost kontakta
  constraint survey_no_contact_clears_fields check (
    (contact_interest = 'none' and salon_name is null and contact_email is null and contact_phone is null)
    or (
      contact_interest in ('info', 'pilot')
      and contact_email is not null
      and (consent_contact = true or consent_contact_revoked_at is not null)
    )
  ),
  -- Klijent ne može izabrati "pilot" (namijenjeno vlasnicima salona)
  constraint survey_customer_contact_interest check (
    role = 'owner' or contact_interest in ('info', 'none')
  ),
  -- Tačan iznos u KM čuva se samo za vlasnike salona
  constraint survey_exact_price_owner_only check (
    role = 'owner' or exact_monthly_price_km is null
  ),
  -- Vrijeme davanja saglasnosti mora postojati ako je bilo koja saglasnost data (ili kasnije povučena)
  constraint survey_consent_timestamp_present check (
    (
      consent_contact = false
      and consent_marketing = false
      and consent_contact_revoked_at is null
      and consent_marketing_revoked_at is null
    )
    or consent_timestamp is not null
  )
);

-- Za slučaj da tabela već postoji iz ranije verzije migracije, dodaj nove kolone idempotentno
alter table public.survey_responses
  add column if not exists submission_id uuid,
  add column if not exists consent_version text not null default '2026-12-20-v1',
  add column if not exists consent_timestamp timestamptz,
  add column if not exists consent_contact_revoked_at timestamptz,
  add column if not exists consent_marketing_revoked_at timestamptz,
  add column if not exists contact_source text not null default 'pilot_survey_web',
  add column if not exists contact_status text not null default 'new';

-- Indeksi za filtriranje, pretragu i sortiranje u admin panelu
create index if not exists idx_survey_responses_created_at
  on public.survey_responses (created_at desc);

create index if not exists idx_survey_responses_role_created
  on public.survey_responses (role, created_at desc);

create index if not exists idx_survey_responses_contact_status
  on public.survey_responses (contact_status, created_at desc)
  where contact_interest in ('info', 'pilot');

create index if not exists idx_survey_responses_contact_interest
  on public.survey_responses (contact_interest, created_at desc);

create unique index if not exists idx_survey_responses_submission_id
  on public.survey_responses (submission_id);

-- Striktno onemogući javno čitanje, izmjenu i brisanje
alter table public.survey_responses enable row level security;

revoke all on table public.survey_responses from anon;
revoke insert, update, delete, truncate on table public.survey_responses from authenticated;
grant select, update, delete on table public.survey_responses to authenticated;

drop policy if exists "survey_admin_select_only" on public.survey_responses;
create policy "survey_admin_select_only"
  on public.survey_responses
  for select
  to authenticated
  using (public.is_platform_admin());

drop policy if exists "survey_admin_update_only" on public.survey_responses;
create policy "survey_admin_update_only"
  on public.survey_responses
  for update
  to authenticated
  using (public.is_platform_admin())
  with check (public.is_platform_admin());

drop policy if exists "survey_admin_delete_only" on public.survey_responses;
create policy "survey_admin_delete_only"
  on public.survey_responses
  for delete
  to authenticated
  using (public.is_platform_admin());
