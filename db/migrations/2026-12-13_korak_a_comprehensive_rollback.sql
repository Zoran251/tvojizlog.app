-- Rollback script for Korak A Comprehensive Migration

begin;

drop trigger if exists trg_track_salon_slug_change on public.saloni;
drop function if exists public.track_salon_slug_change();

drop table if exists public.slug_history cascade;
drop table if exists public.visit_records cascade;
drop table if exists public.pets cascade;
drop table if exists public.consents cascade;

alter table public.termini
  drop column if exists pet_id,
  drop column if exists booking_note;

alter table public.saloni
  drop column if exists city_id;

drop table if exists public.cities cascade;

drop function if exists public.je_telefon_blokiran_za_salon(uuid, text);
drop function if exists public.je_auth_blokiran_za_salon(uuid, uuid);

commit;
