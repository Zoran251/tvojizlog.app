-- SEO kategorizacija salona u 4 kanonske kategorije:
-- 'frizeri' (Frizeri i berberi), 'kozmetika' (Kozmetika i spa),
-- 'grumeri' (Grumeri), 'veterinari' (Veterinari).
-- Idempotentna migracija: dodaje kolonu, backfill-uje postojeće salone na osnovu tipa i naziva,
-- dodaje trigger za buduće upise i ažurira saloni_public / get_public_salon_by_slug.

begin;

-- 1) Pomoćna funkcija za determinističko određivanje kanonske kategorije
create or replace function public.odredi_kategoriju_salona(
  p_kategorija text,
  p_tip text,
  p_naziv text,
  p_opis text default null
)
returns text
language plpgsql
immutable
as $$
declare
  v_kat text := lower(trim(coalesce(p_kategorija, '')));
  v_tip text := lower(trim(coalesce(p_tip, '')));
  v_naziv text := lower(trim(coalesce(p_naziv, '')));
  v_tekst text := trim(v_tip || ' ' || v_naziv || ' ' || lower(trim(coalesce(p_opis, ''))));
begin
  -- Eksplicitna kanonska ili naslijeđena vrijednost
  if v_kat in ('frizeri', 'kozmetika', 'grumeri', 'veterinari') then
    return v_kat;
  elsif v_kat in ('frizer', 'frizeri-i-berberi', 'barberi', 'berberi') then
    return 'frizeri';
  elsif v_kat in ('kozmetika-i-spa') then
    return 'kozmetika';
  elsif v_kat = 'grumer' then
    return 'grumeri';
  elsif v_kat = 'veterinar' then
    return 'veterinari';
  end if;

  -- Prioritet 1: tip salona (iz forme registracije)
  if v_tip <> '' then
    if v_tip ~* '(veterin|\mvet\M|ambulant|pet\s*klinik)' then
      return 'veterinari';
    end if;
    if v_tip ~* '(grumer|groom|šišanj.*pas|njega\s*(pas|ljubim)|pet\s*salon)' then
      return 'grumeri';
    end if;
    if v_tip ~* '(kozmet|spa|wellness|nokt|manikir|pedikir|masaž|masaz|depil|lash|trepavic|brow|obrv|šmink|smink|estetik)' then
      return 'kozmetika';
    end if;
    if v_tip ~* '(frizer|barber|berber|hair|šišanj|sisanj|kosa|fade)' then
      return 'frizeri';
    end if;
  end if;

  -- Prioritet 2: naziv i opis salona
  if v_tekst ~* '(veterin|\mvet\M|ambulant|klinik.*(ps|mačk|ljubim|životinj)|pet\s*klinik)' then
    return 'veterinari';
  end if;
  if v_tekst ~* '(grumer|groom|šišanj.*pas|njega\s*(pas|ljubim)|nega\s*(pas|ljubim)|pet\s*salon|pasji)' then
    return 'grumeri';
  end if;
  if v_tekst ~* '(kozmet|spa|wellness|nokt|nails?|manikir|pedikir|masaž|masaz|depil|lash|trepavic|brow|obrv|šmink|smink|make.?up|estetik|facial|beauty)' then
    return 'kozmetika';
  end if;
  if v_tekst ~* '(frizer|barber|berber|šišanj|sisanj|hair|kosa|frizur|fade|brada)' then
    return 'frizeri';
  end if;

  return 'frizeri';
end;
$$;

-- 2) Kolona kategorija na public.saloni
alter table public.saloni
  add column if not exists kategorija text;

-- 3) Automatski backfill svih postojećih salona i usklađivanje landing_page URL-a
update public.saloni
set
  kategorija = public.odredi_kategoriju_salona(kategorija, tip, naziv, opis),
  landing_page = case
    when slug is not null and length(trim(slug)) > 0 then
      'https://www.tvojizlog.app/' ||
      public.odredi_kategoriju_salona(kategorija, tip, naziv, opis) ||
      '/' ||
      trim(both '/' from trim(slug))
    else landing_page
  end
where kategorija is null
   or kategorija not in ('frizeri', 'kozmetika', 'grumeri', 'veterinari')
   or (
     slug is not null
     and length(trim(slug)) > 0
     and coalesce(landing_page, '') <> (
       'https://www.tvojizlog.app/' ||
       public.odredi_kategoriju_salona(kategorija, tip, naziv, opis) ||
       '/' ||
       trim(both '/' from trim(slug))
     )
   );

alter table public.saloni
  alter column kategorija set default 'frizeri',
  alter column kategorija set not null;

alter table public.saloni
  drop constraint if exists saloni_kategorija_check;

alter table public.saloni
  add constraint saloni_kategorija_check
  check (kategorija in ('frizeri', 'kozmetika', 'grumeri', 'veterinari'));

create index if not exists saloni_kategorija_aktivan_idx
  on public.saloni(kategorija, aktivan);

-- 4) Trigger za buduće upise i izmjene (automatski popunjava/normalizuje kategorija i landing_page)
create or replace function public.sync_salon_kategorija_trigger()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if new.kategorija is null or lower(trim(new.kategorija)) not in ('frizeri', 'kozmetika', 'grumeri', 'veterinari') then
    new.kategorija := public.odredi_kategoriju_salona(new.kategorija, new.tip, new.naziv, new.opis);
  else
    new.kategorija := lower(trim(new.kategorija));
  end if;

  if new.slug is not null and length(trim(new.slug)) > 0 then
    new.landing_page := 'https://www.tvojizlog.app/' || new.kategorija || '/' || trim(both '/' from trim(new.slug));
  end if;

  return new;
end;
$$;

drop trigger if exists trg_saloni_sync_kategorija on public.saloni;
create trigger trg_saloni_sync_kategorija
before insert or update of kategorija, tip, naziv, slug on public.saloni
for each row execute function public.sync_salon_kategorija_trigger();

-- 5) Proširenje javnog pogleda saloni_public i RPC get_public_salon_by_slug kolonom kategorija
drop view if exists public.saloni_public;
create view public.saloni_public
with (security_barrier = true, security_invoker = false) as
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
  kategorija,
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

drop function if exists public.get_public_salon_by_slug(text);
create function public.get_public_salon_by_slug(p_slug text)
returns table (
  id uuid,
  naziv text,
  slug text,
  telefon text,
  adresa text,
  grad text,
  opis text,
  logo_url text,
  boja_primarna text,
  boja_sekundarna text,
  boja_akcent text,
  boja_font text,
  tip text,
  kategorija text,
  radno_od text,
  radno_do text,
  radni_dani_od text,
  radni_dani_do text,
  subota_od text,
  subota_do text,
  nedelja_od text,
  nedelja_do text,
  nedelja_zatvoreno boolean
)
language sql
security definer
set search_path = public
as $$
  select
    s.id,
    s.naziv,
    s.slug,
    s.telefon,
    s.adresa,
    s.grad,
    s.opis,
    s.logo_url,
    s.boja_primarna,
    s.boja_sekundarna,
    s.boja_akcent,
    s.boja_font,
    s.tip,
    s.kategorija,
    s.radno_od,
    s.radno_do,
    s.radni_dani_od,
    s.radni_dani_do,
    s.subota_od,
    s.subota_do,
    s.nedelja_od,
    s.nedelja_do,
    s.nedelja_zatvoreno
  from public.saloni s
  where coalesce(s.aktivan, true)
    and (
      lower(coalesce(s.slug, '')) = lower(trim(coalesce(p_slug, '')))
      or coalesce(s.landing_page, '') ilike '%/' || trim(coalesce(p_slug, ''))
      or coalesce(s.landing_page, '') ilike '%/salon/' || trim(coalesce(p_slug, '')) || '%'
    )
  limit 1;
$$;

revoke all on function public.get_public_salon_by_slug(text) from public;
grant execute on function public.get_public_salon_by_slug(text) to anon, authenticated, service_role;

commit;
