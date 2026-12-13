-- Security Hardening Migration (2026-08-29)
-- 1) Public saloni view (bez email, referal_kod, referal_kod_prijava) + owner-only SELECT na public.saloni
-- 2) RLS za subscription_plans i promo_codes
-- 3) Hardened link_salon_client (sprecavanje preuzimanja tudjih gostujucih redova bez poklapanja email-a)
-- 4) Revoke anon pristupa crnoj listi RPC i provera auth.uid() u je_auth_blokiran / mark_appointment_no_show
-- 5) Indeksirana normalizovana kolona telefon_norm na kupci_crna_lista i salon_clients
-- 6) Distribuirani PostgreSQL rate limiter (api_rate_limits + check_rate_limit)

begin;

-- ---------------------------------------------------------------------------
-- 1. Pomoćna funkcija za javne sub-upite bez oslanjanja na anon SELECT na saloni
-- ---------------------------------------------------------------------------
alter table public.saloni
  add column if not exists auto_confirm boolean not null default false,
  add column if not exists boja_sekundarna text,
  add column if not exists boja_akcent text,
  add column if not exists boja_font text;

create or replace function public.is_salon_active(p_salon_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1
    from public.saloni s
    where s.id = p_salon_id
      and coalesce(s.aktivan, true)
  );
$$;

revoke all on function public.is_salon_active(uuid) from public;
grant execute on function public.is_salon_active(uuid) to anon, authenticated, service_role;

-- Provjera dostupnosti sluga bez izlaganja tabele saloni za anon
create or replace function public.check_salon_slug_available(p_slug text)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select case
    when nullif(trim(coalesce(p_slug, '')), '') is null then false
    else not exists (
      select 1
      from public.saloni s
      where s.slug = trim(p_slug)
    )
  end;
$$;

revoke all on function public.check_salon_slug_available(text) from public;
grant execute on function public.check_salon_slug_available(text) to anon, authenticated, service_role;

-- Ažuriraj javne politike povezanih tabela da koriste is_salon_active()
drop policy if exists usluge_public_read on public.usluge;
create policy usluge_public_read
on public.usluge
for select
to anon, authenticated
using (public.is_salon_active(salon_id));

drop policy if exists lojalnost_public_read on public.lojalnost;
create policy lojalnost_public_read
on public.lojalnost
for select
to anon, authenticated
using (public.is_salon_active(salon_id));

drop policy if exists zaposleni_public_read on public.zaposleni;
create policy zaposleni_public_read
on public.zaposleni
for select
to anon, authenticated
using (aktivan and public.is_salon_active(salon_id));

drop policy if exists "Javni select salon_slike" on public.salon_slike;
create policy "Javni select salon_slike"
on public.salon_slike
for select
to anon, authenticated
using (public.is_salon_active(salon_id));

drop policy if exists "Javni select recenzije" on public.recenzije;
create policy "Javni select recenzije"
on public.recenzije
for select
to anon, authenticated
using (public.is_salon_active(salon_id));

-- ---------------------------------------------------------------------------
-- 2. Javni view saloni_public (bez osjetljivih kolona) + ograničeni SELECT na saloni
-- ---------------------------------------------------------------------------
create or replace view public.saloni_public
with (security_barrier = true) as
select
  id,
  naziv,
  slug,
  telefon,
  adresa,
  grad,
  opis,
  logo_url,
  boja_primarna,
  boja_sekundarna,
  boja_akcent,
  boja_font,
  tip,
  aktivan,
  radno_od,
  radno_do,
  radni_dani_od,
  radni_dani_do,
  subota_od,
  subota_do,
  nedelja_od,
  nedelja_do,
  nedelja_zatvoreno,
  landing_page,
  auto_confirm,
  created_at
from public.saloni
where coalesce(aktivan, true);

revoke all on public.saloni_public from public;
grant select on public.saloni_public to anon, authenticated, service_role;

drop policy if exists saloni_public_read on public.saloni;
drop policy if exists saloni_owner_select on public.saloni;
create policy saloni_owner_select
on public.saloni
for select
to authenticated
using (
  id = auth.uid()
  or (
    coalesce(auth.jwt() ->> 'email', '') <> ''
    and lower(email) = lower(auth.jwt() ->> 'email')
  )
  or preporucio_salon_id = auth.uid()
);

-- ---------------------------------------------------------------------------
-- 3. RLS za subscription_plans i promo_codes
-- ---------------------------------------------------------------------------
alter table public.subscription_plans enable row level security;
alter table public.promo_codes enable row level security;

drop policy if exists subscription_plans_public_read on public.subscription_plans;
create policy subscription_plans_public_read
on public.subscription_plans
for select
to anon, authenticated
using (aktivno = true);

-- promo_codes nema javnih politika (samo service_role ima pristup)

-- ---------------------------------------------------------------------------
-- 4. Izolacija salon_clients po nalogu + sigurno povezivanje u link_salon_client
-- ---------------------------------------------------------------------------
alter table public.salon_clients drop constraint if exists salon_clients_salon_phone_uq;
drop index if exists public.salon_clients_salon_phone_uq;

create unique index if not exists salon_clients_guest_phone_uq
  on public.salon_clients (salon_id, telefon)
  where auth_user_id is null;

create unique index if not exists salon_clients_salon_auth_uq
  on public.salon_clients (salon_id, auth_user_id)
  where auth_user_id is not null;

-- Indeksirane kolone za normalizovani broj telefona (izbjegava full table scan)
alter table public.salon_clients add column if not exists telefon_norm text;
alter table public.kupci_crna_lista add column if not exists telefon_norm text;

create or replace function public._sync_telefon_norm()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  new.telefon_norm := regexp_replace(regexp_replace(coalesce(new.telefon, ''), '[^0-9+]', '', 'g'), '^\+', '');
  if new.telefon_norm = '' then
    new.telefon_norm := null;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_salon_clients_sync_telefon_norm on public.salon_clients;
create trigger trg_salon_clients_sync_telefon_norm
before insert or update of telefon on public.salon_clients
for each row execute function public._sync_telefon_norm();

drop trigger if exists trg_kupci_crna_lista_sync_telefon_norm on public.kupci_crna_lista;
create trigger trg_kupci_crna_lista_sync_telefon_norm
before insert or update of telefon on public.kupci_crna_lista
for each row execute function public._sync_telefon_norm();

update public.salon_clients
set telefon_norm = nullif(regexp_replace(regexp_replace(coalesce(telefon, ''), '[^0-9+]', '', 'g'), '^\+', ''), '')
where telefon_norm is null and telefon is not null;

update public.kupci_crna_lista
set telefon_norm = nullif(regexp_replace(regexp_replace(coalesce(telefon, ''), '[^0-9+]', '', 'g'), '^\+', ''), '')
where telefon_norm is null and telefon is not null;

create index if not exists salon_clients_telefon_norm_idx
  on public.salon_clients (salon_id, telefon_norm)
  where telefon_norm is not null;

create index if not exists salon_clients_auth_telefon_norm_idx
  on public.salon_clients (telefon_norm)
  where auth_user_id is not null and telefon_norm is not null;

create index if not exists kupci_crna_lista_telefon_norm_idx
  on public.kupci_crna_lista (telefon_norm)
  where aktivan = true and telefon_norm is not null;

create or replace function public.link_salon_client(
  p_salon_id uuid,
  p_telefon text,
  p_ime text,
  p_email text
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := auth.uid();
  v_jwt_email text := nullif(lower(trim(coalesce(auth.jwt() ->> 'email', ''))), '');
  v_telefon text := trim(coalesce(p_telefon, ''));
  v_ime text := coalesce(nullif(trim(coalesce(p_ime, '')), ''), 'Klijent');
  v_email text := coalesce(v_jwt_email, nullif(lower(trim(coalesce(p_email, ''))), ''));
  r_client_id uuid;
begin
  if v_uid is null then
    raise exception 'Niste prijavljeni.';
  end if;
  if v_telefon = '' then
    raise exception 'Telefon je obavezan.';
  end if;
  if not exists (select 1 from public.saloni s where s.id = p_salon_id and coalesce(s.aktivan, true)) then
    raise exception 'Salon nije pronađen.';
  end if;

  -- 1) Ako korisnik već ima profil u ovom salonu, ažuriraj njegov sopstveni red
  select c.id into r_client_id
  from public.salon_clients c
  where c.salon_id = p_salon_id
    and c.auth_user_id = v_uid
  limit 1;

  if r_client_id is not null then
    update public.salon_clients sc
    set
      ime = v_ime,
      telefon = v_telefon,
      email = coalesce(v_email, sc.email),
      updated_at = now()
    where sc.id = r_client_id;
    return r_client_id;
  end if;

  -- 2) Poveži postojeći gostujući red SAMO ako ima isti verifikovani email iz JWT tokena
  if v_jwt_email is not null then
    select c.id into r_client_id
    from public.salon_clients c
    where c.salon_id = p_salon_id
      and c.auth_user_id is null
      and c.email is not null
      and lower(trim(c.email)) = v_jwt_email
    limit 1;

    if r_client_id is not null then
      update public.salon_clients sc
      set
        auth_user_id = v_uid,
        ime = v_ime,
        telefon = v_telefon,
        email = v_jwt_email,
        updated_at = now()
      where sc.id = r_client_id;
      return r_client_id;
    end if;
  end if;

  -- 3) U suprotnom kreiraj izolovan profil samo za ovog prijavljenog kupca
  insert into public.salon_clients (salon_id, auth_user_id, ime, telefon, email)
  values (p_salon_id, v_uid, v_ime, v_telefon, v_email)
  returning id into r_client_id;

  return r_client_id;
end;
$$;

revoke all on function public.link_salon_client(uuid, text, text, text) from public, anon;
grant execute on function public.link_salon_client(uuid, text, text, text) to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 5. Zaštita crne liste i RPC funkcija (ukidanje anon enumeracije + search_path)
-- ---------------------------------------------------------------------------
revoke all on function public.je_telefon_blokiran(text) from public, anon, authenticated;
grant execute on function public.je_telefon_blokiran(text) to service_role;

create or replace function public.je_auth_blokiran(p_uid uuid)
returns boolean
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
begin
  if current_setting('request.jwt.claim.role', true) is distinct from 'service_role' then
    if auth.uid() is null or auth.uid() is distinct from p_uid then
      raise exception 'Nedozvoljen pristup proveri blokade.';
    end if;
  end if;

  return exists (
    select 1
    from public.kupci_crna_lista k
    where k.auth_user_id = p_uid
      and k.aktivan = true
      and (k.blocked_until is null or k.blocked_until > now())
  )
  or exists (
    select 1
    from public.kupci_crna_lista k
    join public.kupac_nalozi kn on kn.auth_user_id = p_uid
    where public.normalizuj_telefon(k.telefon) = public.normalizuj_telefon(kn.telefon)
      and public.normalizuj_telefon(kn.telefon) is not null
      and k.aktivan = true
      and (k.blocked_until is null or k.blocked_until > now())
  );
end;
$$;

revoke all on function public.je_auth_blokiran(uuid) from public, anon;
grant execute on function public.je_auth_blokiran(uuid) to authenticated, service_role;

create or replace function public.mark_appointment_no_show(
  p_termin_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_termin record;
  v_strike jsonb;
  v_nivo integer;
  v_role text := coalesce(current_setting('request.jwt.claim.role', true), '');
  v_jwt_email text := nullif(lower(trim(coalesce(auth.jwt() ->> 'email', ''))), '');
begin
  if v_role <> 'service_role' and auth.uid() is null then
    return jsonb_build_object('ok', false, 'error', 'Niste prijavljeni.');
  end if;

  select
    t.id,
    t.salon_id,
    t.client_id,
    t.status,
    sc.auth_user_id,
    coalesce(sc.telefon, t.telefon_klijenta) as telefon,
    coalesce(sc.ime, t.ime_klijenta) as ime
  into v_termin
  from public.termini t
  left join public.salon_clients sc
    on sc.id = t.client_id
  where t.id = p_termin_id
  limit 1;

  if v_termin.id is null then
    return jsonb_build_object('ok', false, 'error', 'Termin nije pronađen.');
  end if;

  if v_role <> 'service_role' then
    if not exists (
      select 1
      from public.saloni s
      where s.id = v_termin.salon_id
        and (
          s.id = auth.uid()
          or (v_jwt_email is not null and lower(s.email) = v_jwt_email)
        )
    ) then
      return jsonb_build_object('ok', false, 'error', 'Nemate pravo pristupa ovom terminu.');
    end if;
  end if;

  update public.termini
  set status = 'nije_dosao'
  where id = p_termin_id;

  v_strike := public._evidentiraj_crna_lista_prekrsaj(
    v_termin.auth_user_id,
    v_termin.telefon,
    v_termin.ime,
    'nije_dosao',
    0,
    v_termin.salon_id,
    p_termin_id
  );
  v_nivo := coalesce((v_strike->>'nivo')::integer, 1);

  return jsonb_build_object(
    'ok', true,
    'nivo', v_nivo,
    'broj_prekrsaja', (v_strike->>'broj_prekrsaja')::integer,
    'blocked_until', v_strike->'blocked_until',
    'message',
    case
      when v_nivo = 1 then 'Termin je označen kao nedolazak. Kupcu je izrečena blokada 1. nivoa (7 dana).'
      when v_nivo = 2 then 'Termin je označen kao nedolazak. Kupcu je izrečena blokada 2. nivoa (1 mjesec).'
      else 'Termin je označen kao nedolazak. Kupcu je izrečena blokada 3. nivoa (trajna blokada).'
    end
  );
end;
$$;

revoke all on function public.mark_appointment_no_show(uuid) from public, anon;
grant execute on function public.mark_appointment_no_show(uuid) to authenticated, service_role;

-- Pin search_path na postojecim funkcijama gde je potrebno
alter function public.set_updated_at() set search_path = public, pg_temp;
alter function public.create_authenticated_booking(uuid, uuid, uuid, uuid, text, text, timestamptz, text) set search_path = public, pg_temp;
alter function public.cancel_customer_appointment(uuid, uuid) set search_path = public, pg_temp;
alter function public._zaposleni_radni_prozor_za_termin(uuid, timestamptz, int) set search_path = public, pg_temp;
alter function public.trg_termini_poslovna_pravila() set search_path = public, pg_temp;

-- ---------------------------------------------------------------------------
-- 6. Distribuirani rate limiter u PostgreSQL (za Vercel serverless instance)
-- ---------------------------------------------------------------------------
create table if not exists public.api_rate_limits (
  key text primary key,
  hits integer not null default 1,
  reset_at timestamptz not null
);

create index if not exists api_rate_limits_reset_at_idx
  on public.api_rate_limits (reset_at);

alter table public.api_rate_limits enable row level security;

create or replace function public.check_rate_limit(
  p_key text,
  p_max_requests integer,
  p_window_ms integer
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_now timestamptz := now();
  v_window interval := (greatest(p_window_ms, 1000)::text || ' milliseconds')::interval;
  v_hits integer;
  v_reset timestamptz;
begin
  -- Povremeno očisti istekle zapise
  if random() < 0.02 then
    delete from public.api_rate_limits where reset_at < v_now - interval '5 minutes';
  end if;

  insert into public.api_rate_limits (key, hits, reset_at)
  values (p_key, 1, v_now + v_window)
  on conflict (key) do update
  set
    hits = case
      when api_rate_limits.reset_at <= v_now then 1
      else api_rate_limits.hits + 1
    end,
    reset_at = case
      when api_rate_limits.reset_at <= v_now then v_now + v_window
      else api_rate_limits.reset_at
    end
  returning hits, reset_at into v_hits, v_reset;

  return jsonb_build_object(
    'ok', v_hits <= p_max_requests,
    'remaining', greatest(0, p_max_requests - v_hits),
    'reset_at', v_reset
  );
end;
$$;

revoke all on function public.check_rate_limit(text, integer, integer) from public, anon, authenticated;
grant execute on function public.check_rate_limit(text, integer, integer) to service_role;

commit;
