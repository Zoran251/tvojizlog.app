-- Omogućava javni SELECT na saloni_public za anon/authenticated bez izlaganja osjetljivih kolona,
-- kao i siguran SECURITY DEFINER RPC get_public_salon_by_slug za javnu stranicu salona.

create or replace view public.saloni_public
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

create or replace function public.get_public_salon_by_slug(p_slug text)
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
      or coalesce(s.landing_page, '') ilike '%/salon/' || trim(coalesce(p_slug, '')) || '%'
    )
  limit 1;
$$;

revoke all on function public.get_public_salon_by_slug(text) from public;
grant execute on function public.get_public_salon_by_slug(text) to anon, authenticated, service_role;
