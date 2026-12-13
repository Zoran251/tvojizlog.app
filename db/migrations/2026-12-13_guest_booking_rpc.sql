-- Gostujuće zakazivanje termina (bez prijave kupca) uz očuvanje svih poslovnih pravila i izolacije salon_clients.
-- Koristi se kao RPC fallback kada service_role ključ nije konfigurisan u API sloju,
-- te ispravlja parcijalni indeks za gostujuće redove u salon_clients (auth_user_id is null).

begin;

create or replace function public.create_guest_booking(
  p_salon_id uuid,
  p_usluga_id uuid,
  p_zaposleni_id uuid,
  p_ime text,
  p_telefon text,
  p_email text,
  p_datum_vrijeme timestamptz,
  p_napomena text
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_id uuid;
  v_client_id uuid;
  v_ime text := trim(coalesce(p_ime, ''));
  v_telefon text := trim(coalesce(p_telefon, ''));
  v_telefon_norm text := nullif(regexp_replace(regexp_replace(coalesce(p_telefon, ''), '[^0-9+]', '', 'g'), '^\+', ''), '');
  v_email text := nullif(lower(trim(coalesce(p_email, ''))), '');
begin
  if p_salon_id is null then
    raise exception 'Nedostaje salon.';
  end if;
  if v_ime = '' then
    raise exception 'Ime klijenta je obavezno.';
  end if;
  if v_telefon = '' then
    raise exception 'Telefon klijenta je obavezan.';
  end if;
  if p_datum_vrijeme is null then
    raise exception 'Datum i vrijeme su obavezni.';
  end if;

  if public.je_telefon_blokiran(v_telefon) then
    raise exception 'BLOKIRAN: Ovaj broj telefona je privremeno ili trajno blokiran.';
  end if;

  if not exists (
    select 1
    from public.saloni s
    where s.id = p_salon_id
      and coalesce(s.aktivan, true)
  ) then
    raise exception 'Salon nije pronađen.';
  end if;

  if p_usluga_id is not null and not exists (
    select 1
    from public.usluge u
    where u.id = p_usluga_id
      and u.salon_id = p_salon_id
      and coalesce(u.aktivan, true)
  ) then
    raise exception 'Usluga nije pronađena za ovaj salon.';
  end if;

  if p_zaposleni_id is not null and not exists (
    select 1
    from public.zaposleni z
    where z.id = p_zaposleni_id
      and z.salon_id = p_salon_id
      and z.aktivan
  ) then
    raise exception 'Zaposleni nije pronađen za ovaj salon.';
  end if;

  -- Pronađi postojeći gostujući red za ovaj salon i telefon (ne diramo redove sa auth_user_id)
  select sc.id
  into v_client_id
  from public.salon_clients sc
  where sc.salon_id = p_salon_id
    and sc.auth_user_id is null
    and (
      sc.telefon = v_telefon
      or (v_telefon_norm is not null and sc.telefon_norm = v_telefon_norm)
    )
  limit 1;

  if v_client_id is not null then
    update public.salon_clients sc
    set
      ime = v_ime,
      email = coalesce(v_email, sc.email),
      updated_at = now()
    where sc.id = v_client_id;
  else
    insert into public.salon_clients (salon_id, auth_user_id, ime, telefon, email)
    values (p_salon_id, null, v_ime, v_telefon, v_email)
    on conflict (salon_id, telefon) where auth_user_id is null
    do update set
      ime = excluded.ime,
      email = coalesce(excluded.email, public.salon_clients.email),
      updated_at = now()
    returning id into v_client_id;
  end if;

  insert into public.termini (
    salon_id,
    client_id,
    usluga_id,
    zaposleni_id,
    ime_klijenta,
    telefon_klijenta,
    datum_vrijeme,
    napomena,
    status
  )
  values (
    p_salon_id,
    v_client_id,
    p_usluga_id,
    p_zaposleni_id,
    v_ime,
    v_telefon,
    p_datum_vrijeme,
    nullif(trim(coalesce(p_napomena, '')), ''),
    'ceka'
  )
  returning id into v_id;

  return v_id;
end;
$$;

revoke all on function public.create_guest_booking(uuid, uuid, uuid, text, text, text, timestamptz, text) from public;
grant execute on function public.create_guest_booking(uuid, uuid, uuid, text, text, text, timestamptz, text) to anon, authenticated, service_role;

commit;
