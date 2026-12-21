-- Namjenska tabela za platformskog administratora (isključivo info@tvojizlog.app)
-- Sigurno za ponovno pokretanje (idempotentno).

create table if not exists public.admin (
  id uuid primary key default gen_random_uuid(),
  email text not null,
  role text not null default 'platform_admin',
  aktivan boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint admin_only_owner_email check (lower(btrim(email)) = 'info@tvojizlog.app'),
  constraint admin_email_lowercase_unique unique (email)
);

-- Omogući Row Level Security — niko drugi ne može čitati ni mijenjati tabelu
alter table public.admin enable row level security;

revoke all on table public.admin from anon;
revoke insert, update, delete, truncate on table public.admin from authenticated;
grant select on table public.admin to authenticated;

drop policy if exists "admin_select_self_only" on public.admin;
create policy "admin_select_self_only"
  on public.admin
  for select
  to authenticated
  using (
    aktivan = true
    and lower(btrim(email)) = 'info@tvojizlog.app'
    and lower(btrim(coalesce(auth.jwt() ->> 'email', ''))) = 'info@tvojizlog.app'
  );

-- Helper funkcija koju mogu koristiti buduće RLS politike (npr. za anketu)
create or replace function public.is_platform_admin()
returns boolean
language sql
stable
security definer
set search_path = public, auth
as $$
  select exists (
    select 1
    from public.admin a
    where a.aktivan = true
      and lower(btrim(a.email)) = 'info@tvojizlog.app'
      and lower(btrim(coalesce(auth.jwt() ->> 'email', ''))) = 'info@tvojizlog.app'
  );
$$;

revoke all on function public.is_platform_admin() from public;
grant execute on function public.is_platform_admin() to authenticated;
grant execute on function public.is_platform_admin() to service_role;

-- Automatsko ažuriranje updated_at kolone
create or replace function public.touch_admin_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists trg_admin_updated_at on public.admin;
create trigger trg_admin_updated_at
  before update on public.admin
  for each row
  execute function public.touch_admin_updated_at();

-- Upiši isključivo vlasnika platforme
insert into public.admin (email, role, aktivan)
values ('info@tvojizlog.app', 'platform_admin', true)
on conflict (email) do update
set role = 'platform_admin',
    aktivan = true,
    updated_at = now();
