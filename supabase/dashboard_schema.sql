-- ============================================================================
-- FleetStudio - Dashboard client : vehicles, clients, bookings (idempotent)
-- A executer dans Supabase > SQL Editor (apres supabase/schema.sql).
-- ============================================================================
create extension if not exists "pgcrypto";

-- 1. VEHICLES -----------------------------------------------------------------
create table if not exists public.vehicles (
  id uuid primary key default gen_random_uuid(),
  agency_id uuid not null references public.agencies(id) on delete cascade,
  name text not null,
  brand text not null default '',
  model_3d_key text,
  default_color text not null default 'black',
  photo_url text,
  license_plate text not null default '',
  daily_price numeric not null default 0 check (daily_price >= 0),
  deposit_amount numeric not null default 0 check (deposit_amount >= 0),
  included_km_per_day integer not null default 100 check (included_km_per_day >= 0),
  extra_km_price numeric not null default 0 check (extra_km_price >= 0),
  status text not null default 'available'
    check (status in ('available', 'rented', 'maintenance')),
  show_in_showroom boolean not null default true,
  created_at timestamptz not null default now()
);
-- Securite : si une ancienne table vehicles existait deja, on ajoute les colonnes manquantes
alter table public.vehicles add column if not exists agency_id uuid references public.agencies(id) on delete cascade;
alter table public.vehicles add column if not exists name text not null default '';
alter table public.vehicles add column if not exists brand text not null default '';
alter table public.vehicles add column if not exists model_3d_key text;
alter table public.vehicles add column if not exists default_color text not null default 'black';
alter table public.vehicles add column if not exists photo_url text;
alter table public.vehicles add column if not exists license_plate text not null default '';
alter table public.vehicles add column if not exists daily_price numeric not null default 0;
alter table public.vehicles add column if not exists deposit_amount numeric not null default 0;
alter table public.vehicles add column if not exists included_km_per_day integer not null default 100;
alter table public.vehicles add column if not exists extra_km_price numeric not null default 0;
alter table public.vehicles add column if not exists status text not null default 'available';
alter table public.vehicles add column if not exists show_in_showroom boolean not null default true;
alter table public.vehicles add column if not exists created_at timestamptz not null default now();

create index if not exists idx_vehicles_agency on public.vehicles (agency_id);

-- 2. CLIENTS ------------------------------------------------------------------
create table if not exists public.clients (
  id uuid primary key default gen_random_uuid(),
  agency_id uuid not null references public.agencies(id) on delete cascade,
  full_name text not null,
  phone_whatsapp text not null default '',
  email text not null default '',
  notes text not null default '',
  created_at timestamptz not null default now()
);
-- Securite : si une ancienne table clients existait deja, on ajoute les colonnes manquantes
alter table public.clients add column if not exists agency_id uuid references public.agencies(id) on delete cascade;
alter table public.clients add column if not exists full_name text not null default '';
alter table public.clients add column if not exists phone_whatsapp text not null default '';
alter table public.clients add column if not exists email text not null default '';
alter table public.clients add column if not exists notes text not null default '';
alter table public.clients add column if not exists created_at timestamptz not null default now();

create index if not exists idx_clients_agency on public.clients (agency_id);

-- 3. BOOKINGS -----------------------------------------------------------------
-- La table `bookings` existe deja (schema.sql, demandes WhatsApp). On la cree
-- si absente, puis on l'etend sans rien casser (colonnes additives).
create table if not exists public.bookings (
  id uuid primary key default gen_random_uuid(),
  agency_id uuid not null references public.agencies(id) on delete cascade,
  vehicle_id uuid references public.vehicles(id) on delete set null,
  client_id uuid references public.clients(id) on delete set null,
  start_date date,
  end_date date,
  total_price numeric,
  deposit_amount numeric not null default 0,
  deposit_status text not null default 'pending',
  status text not null default 'confirmed',
  created_at timestamptz not null default now()
);

alter table public.bookings add column if not exists vehicle_id uuid references public.vehicles(id) on delete set null;
alter table public.bookings add column if not exists client_id uuid references public.clients(id) on delete set null;
alter table public.bookings add column if not exists start_date date;
alter table public.bookings add column if not exists end_date date;
alter table public.bookings add column if not exists total_price numeric;
alter table public.bookings add column if not exists deposit_amount numeric not null default 0;
alter table public.bookings add column if not exists deposit_status text not null default 'pending';

do $$
begin
  -- Anciennes colonnes de la table de demandes WhatsApp : deviennent optionnelles
  if exists (select 1 from information_schema.columns where table_schema='public' and table_name='bookings' and column_name='car_id') then
    alter table public.bookings alter column car_id drop not null;
    alter table public.bookings alter column car_name drop not null;
    alter table public.bookings alter column start_time drop not null;
    alter table public.bookings alter column end_time drop not null;
  end if;

  alter table public.bookings drop constraint if exists bookings_status_check;
  alter table public.bookings add constraint bookings_status_check
    check (status in ('requested','reserved','unavailable','confirmed','active','completed','cancelled'));

  alter table public.bookings drop constraint if exists bookings_deposit_status_check;
  alter table public.bookings add constraint bookings_deposit_status_check
    check (deposit_status in ('pending','held','returned'));
end $$;

create index if not exists idx_bookings_vehicle on public.bookings (vehicle_id);
create index if not exists idx_bookings_client on public.bookings (client_id);

-- 4. RLS : chaque agence ne voit / modifie que ses donnees --------------------
alter table public.vehicles enable row level security;
alter table public.clients enable row level security;
-- (bookings : RLS et politiques par agence deja definies dans schema.sql)

-- vehicles
drop policy if exists "vehicles_select_own" on public.vehicles;
create policy "vehicles_select_own" on public.vehicles for select to authenticated
  using (exists (select 1 from public.agencies a where a.id = vehicles.agency_id and a.user_id = auth.uid()));

drop policy if exists "vehicles_insert_own" on public.vehicles;
create policy "vehicles_insert_own" on public.vehicles for insert to authenticated
  with check (exists (select 1 from public.agencies a where a.id = vehicles.agency_id and a.user_id = auth.uid()));

drop policy if exists "vehicles_update_own" on public.vehicles;
create policy "vehicles_update_own" on public.vehicles for update to authenticated
  using (exists (select 1 from public.agencies a where a.id = vehicles.agency_id and a.user_id = auth.uid()))
  with check (exists (select 1 from public.agencies a where a.id = vehicles.agency_id and a.user_id = auth.uid()));

drop policy if exists "vehicles_delete_own" on public.vehicles;
create policy "vehicles_delete_own" on public.vehicles for delete to authenticated
  using (exists (select 1 from public.agencies a where a.id = vehicles.agency_id and a.user_id = auth.uid()));

-- Showroom public : lecture des vehicules visibles uniquement, SANS la plaque ni la caution
drop policy if exists "vehicles_select_public_showroom" on public.vehicles;
create policy "vehicles_select_public_showroom" on public.vehicles for select to anon
  using (show_in_showroom = true);

revoke select on public.vehicles from anon;
grant select (id, agency_id, name, brand, model_3d_key, default_color, photo_url,
              daily_price, included_km_per_day, extra_km_price, status,
              show_in_showroom, created_at)
  on public.vehicles to anon;

-- clients
drop policy if exists "clients_select_own" on public.clients;
create policy "clients_select_own" on public.clients for select to authenticated
  using (exists (select 1 from public.agencies a where a.id = clients.agency_id and a.user_id = auth.uid()));

drop policy if exists "clients_insert_own" on public.clients;
create policy "clients_insert_own" on public.clients for insert to authenticated
  with check (exists (select 1 from public.agencies a where a.id = clients.agency_id and a.user_id = auth.uid()));

drop policy if exists "clients_update_own" on public.clients;
create policy "clients_update_own" on public.clients for update to authenticated
  using (exists (select 1 from public.agencies a where a.id = clients.agency_id and a.user_id = auth.uid()))
  with check (exists (select 1 from public.agencies a where a.id = clients.agency_id and a.user_id = auth.uid()));

drop policy if exists "clients_delete_own" on public.clients;
create policy "clients_delete_own" on public.clients for delete to authenticated
  using (exists (select 1 from public.agencies a where a.id = clients.agency_id and a.user_id = auth.uid()));

-- 5. ABONNEMENT STRIPE ---------------------------------------------------------
alter table public.agencies add column if not exists subscription_status text not null default 'inactive';
alter table public.agencies add column if not exists subscription_plan text;
alter table public.agencies add column if not exists stripe_customer_id text;
alter table public.agencies add column if not exists stripe_subscription_id text;
alter table public.agencies add column if not exists stripe_session_id text;
alter table public.agencies drop constraint if exists agencies_subscription_status_check;
alter table public.agencies add constraint agencies_subscription_status_check
  check (subscription_status in ('inactive', 'active', 'trialing', 'past_due', 'canceled'));
alter table public.agencies drop constraint if exists agencies_subscription_plan_check;
alter table public.agencies add constraint agencies_subscription_plan_check
  check (subscription_plan is null or subscription_plan in ('starter', 'max'));
create index if not exists idx_agencies_stripe_sub on public.agencies (stripe_subscription_id);
create index if not exists idx_agencies_stripe_customer on public.agencies (stripe_customer_id);
