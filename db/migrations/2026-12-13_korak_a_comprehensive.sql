-- Korak (a) Comprehensive Migration: Slug History, Pets/Client Records, Per-Salon Blacklist Isolation, Consents, Cities Seed.
-- Idempotent & safe (uses IF NOT EXISTS / DROP POLICY IF EXISTS).

begin;

-- 1) Slug History & Redirection Support
create table if not exists public.slug_history (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.saloni(id) on delete cascade,
  old_slug text not null unique,
  created_at timestamptz not null default now()
);

create index if not exists slug_history_business_idx on public.slug_history(business_id);
create index if not exists slug_history_old_slug_idx on public.slug_history(old_slug);

alter table public.slug_history enable row level security;

drop policy if exists slug_history_public_read on public.slug_history;
create policy slug_history_public_read
on public.slug_history
for select
to anon, authenticated
using (true);

drop policy if exists slug_history_owner_all on public.slug_history;
create policy slug_history_owner_all
on public.slug_history
for all
to authenticated
using (business_id = auth.uid())
with check (business_id = auth.uid());

-- Trigger to record old slug on update
create or replace function public.track_salon_slug_change()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if old.slug is not null and old.slug is distinct from new.slug then
    insert into public.slug_history (business_id, old_slug)
    values (old.id, old.slug)
    on conflict (old_slug) do nothing;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_track_salon_slug_change on public.saloni;
create trigger trg_track_salon_slug_change
after update of slug on public.saloni
for each row execute function public.track_salon_slug_change();


-- 2) Pets and Client Records (Kartoni ljubimaca i klijenata)
create table if not exists public.pets (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.saloni(id) on delete cascade,
  client_id uuid null references public.salon_clients(id) on delete set null,
  name text not null,
  species text not null default 'pas' check (species in ('pas', 'macka', 'ostalo', 'kosa', 'koza', 'tretman')),
  breed text,
  weight_kg numeric(5,2) check (weight_kg >= 0 and weight_kg <= 500),
  allergies_behavior text,
  consent_id uuid null,
  retention_until date null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz null
);

create index if not exists pets_business_idx on public.pets(business_id);
create index if not exists pets_client_idx on public.pets(client_id);

alter table public.pets enable row level security;

drop policy if exists pets_owner_all on public.pets;
create policy pets_owner_all
on public.pets
for all
to authenticated
using (business_id = auth.uid())
with check (business_id = auth.uid());

drop policy if exists pets_client_read on public.pets;
create policy pets_client_read
on public.pets
for select
to authenticated
using (
  exists (
    select 1 from public.salon_clients sc
    where sc.id = pets.client_id
      and sc.auth_user_id = auth.uid()
  )
);


create table if not exists public.visit_records (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.saloni(id) on delete cascade,
  appointment_id uuid null references public.termini(id) on delete set null,
  pet_id uuid null references public.pets(id) on delete set null,
  client_id uuid null references public.salon_clients(id) on delete set null,
  performed_by uuid null references public.zaposleni(id) on delete set null,
  summary text not null,
  findings text,
  recommendation text,
  next_check_date date null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists visit_records_business_idx on public.visit_records(business_id);
create index if not exists visit_records_pet_idx on public.visit_records(pet_id);
create index if not exists visit_records_client_idx on public.visit_records(client_id);

alter table public.visit_records enable row level security;

drop policy if exists visit_records_owner_all on public.visit_records;
create policy visit_records_owner_all
on public.visit_records
for all
to authenticated
using (business_id = auth.uid())
with check (business_id = auth.uid());

-- Add pet_id and booking_note to termini if not present
alter table public.termini
  add column if not exists pet_id uuid null references public.pets(id) on delete set null,
  add column if not exists booking_note text null;

create index if not exists termini_pet_id_idx on public.termini(pet_id);


-- 3) Consents (Saglasnost)
create table if not exists public.consents (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.saloni(id) on delete cascade,
  subject_type text not null check (subject_type in ('client', 'pet')),
  subject_identifier text not null, -- email or phone or client_id string
  purpose text not null,
  policy_version int not null default 1,
  text_snapshot_hash text not null,
  granted_at timestamptz not null default now(),
  revoked_at timestamptz null
);

create index if not exists consents_business_idx on public.consents(business_id);

alter table public.consents enable row level security;

drop policy if exists consents_owner_all on public.consents;
create policy consents_owner_all
on public.consents
for all
to authenticated
using (business_id = auth.uid())
with check (business_id = auth.uid());


-- 4) Per-Salon Blacklist Isolation (A4.5)
-- Ensure kupci_crna_lista enforces salon isolation strictly
alter table public.kupci_crna_lista
  add column if not exists salon_id uuid references public.saloni(id) on delete cascade;

-- Per-salon check functions
create or replace function public.je_telefon_blokiran_za_salon(p_salon_id uuid, p_telefon text)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1
    from public.kupci_crna_lista k
    where k.salon_id = p_salon_id
      and public.normalizuj_telefon(k.telefon) = public.normalizuj_telefon(p_telefon)
      and public.normalizuj_telefon(p_telefon) is not null
      and k.aktivan = true
      and (k.blocked_until is null or k.blocked_until > now())
  );
$$;

create or replace function public.je_auth_blokiran_za_salon(p_salon_id uuid, p_uid uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1
    from public.kupci_crna_lista k
    where k.salon_id = p_salon_id
      and k.auth_user_id = p_uid
      and k.aktivan = true
      and (k.blocked_until is null or k.blocked_until > now())
  )
  or exists (
    select 1
    from public.kupci_crna_lista k
    join public.kupac_nalozi kn on kn.auth_user_id = p_uid
    where k.salon_id = p_salon_id
      and public.normalizuj_telefon(k.telefon) = public.normalizuj_telefon(kn.telefon)
      and public.normalizuj_telefon(kn.telefon) is not null
      and k.aktivan = true
      and (k.blocked_until is null or k.blocked_until > now())
  );
$$;

revoke all on function public.je_telefon_blokiran_za_salon(uuid, text) from public, anon;
revoke all on function public.je_auth_blokiran_za_salon(uuid, uuid) from public, anon;
grant execute on function public.je_telefon_blokiran_za_salon(uuid, text) to anon, authenticated, service_role;
grant execute on function public.je_auth_blokiran_za_salon(uuid, uuid) to anon, authenticated, service_role;


-- 5) Cities and Hubs Support
create table if not exists public.cities (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  display_name text not null,
  country text not null default 'BiH',
  region text
);

create index if not exists cities_slug_idx on public.cities(slug);

alter table public.cities enable row level security;

drop policy if exists cities_public_read on public.cities;
create policy cities_public_read
on public.cities
for select
to anon, authenticated
using (true);

alter table public.saloni
  add column if not exists city_id uuid null references public.cities(id) on delete set null;

-- Seed initial cities (BiH & Serbia)
insert into public.cities (slug, display_name, country, region) values
  ('banja-luka', 'Banja Luka', 'BiH', 'Republika Srpska'),
  ('sarajevo', 'Sarajevo', 'BiH', 'Federacija BiH'),
  ('tuzla', 'Tuzla', 'BiH', 'Federacija BiH'),
  ('zenica', 'Zenica', 'BiH', 'Federacija BiH'),
  ('mostar', 'Mostar', 'BiH', 'Federacija BiH'),
  ('bijeljina', 'Bijeljina', 'BiH', 'Republika Srpska'),
  ('prijedor', 'Prijedor', 'BiH', 'Republika Srpska'),
  ('doboj', 'Doboj', 'BiH', 'Republika Srpska'),
  ('brcko', 'Brčko', 'BiH', 'Brčko Distrikt'),
  ('trebinje', 'Trebinje', 'BiH', 'Republika Srpska'),
  ('kozarska-dubica', 'Kozarska Dubica', 'BiH', 'Republika Srpska'),
  ('gradiska', 'Gradiška', 'BiH', 'Republika Srpska'),
  ('beograd', 'Beograd', 'Srbija', 'Centralna Srbija'),
  ('novi-sad', 'Novi Sad', 'Srbija', 'Vojvodina'),
  ('nis', 'Niš', 'Srbija', 'Centralna Srbija'),
  ('kragujevac', 'Kragujevac', 'Srbija', 'Centralna Srbija'),
  ('subotica', 'Subotica', 'Srbija', 'Vojvodina')
on conflict (slug) do nothing;

commit;
