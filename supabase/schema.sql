-- ============================================================================
-- FleetStudio — Schéma Supabase (Agences, Flotte, Réservations & RLS)
-- ============================================================================

create extension if not exists "pgcrypto";

-- 1. Table `agencies`
create table if not exists public.agencies (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  slug text not null unique,
  whatsapp_phone text not null,
  logo_url text,
  fleet jsonb not null default '[]'::jsonb,
  is_unlocked boolean not null default false,
  stripe_session_id text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint agencies_owner_unique unique (owner_id)
);

-- 2. Table `bookings`
create table if not exists public.bookings (
  id uuid primary key default gen_random_uuid(),
  agency_id uuid not null references public.agencies(id) on delete cascade,
  car_id text not null,
  car_name text not null,
  start_time timestamptz not null,
  end_time timestamptz not null,
  status text not null default 'requested' check (status in ('requested', 'reserved', 'unavailable')),
  client_name text,
  client_phone text,
  paint text,
  total_price numeric,
  notes text,
  created_at timestamptz not null default now(),
  constraint bookings_time_order_check check (end_time > start_time)
);

create index if not exists idx_bookings_agency_car_time
  on public.bookings (agency_id, car_id, start_time, end_time);

-- 3. Trigger anti-double réservation sur la même voiture au même horaire
create or replace function public.prevent_booking_overlap()
returns trigger
language plpgsql
as $$
begin
  if exists (
    select 1
    from public.bookings b
    where b.agency_id = new.agency_id
      and b.car_id = new.car_id
      and b.id <> coalesce(new.id, '00000000-0000-0000-0000-000000000000'::uuid)
      and b.start_time < new.end_time
      and b.end_time > new.start_time
  ) then
    raise exception 'DOUBLE_BOOKING: Ce véhicule possède déjà un créneau sur cette plage horaire.'
      using errcode = '23P01';
  end if;
  return new;
end;
$$;

drop trigger if exists trg_prevent_booking_overlap on public.bookings;
create trigger trg_prevent_booking_overlap
  before insert or update on public.bookings
  for each row
  execute function public.prevent_booking_overlap();

-- 4. Activation de la Row Level Security (RLS)
alter table public.agencies enable row level security;
alter table public.bookings enable row level security;

-- Politiques RLS : `agencies`
drop policy if exists "agencies_select_own" on public.agencies;
create policy "agencies_select_own"
  on public.agencies
  for select
  to authenticated
  using (owner_id = auth.uid());

drop policy if exists "agencies_select_public_showroom" on public.agencies;
create policy "agencies_select_public_showroom"
  on public.agencies
  for select
  to anon, authenticated
  using (is_unlocked = true);

drop policy if exists "agencies_insert_own" on public.agencies;
create policy "agencies_insert_own"
  on public.agencies
  for insert
  to authenticated
  with check (owner_id = auth.uid());

drop policy if exists "agencies_update_own" on public.agencies;
create policy "agencies_update_own"
  on public.agencies
  for update
  to authenticated
  using (owner_id = auth.uid())
  with check (owner_id = auth.uid());

drop policy if exists "agencies_delete_own" on public.agencies;
create policy "agencies_delete_own"
  on public.agencies
  for delete
  to authenticated
  using (owner_id = auth.uid());

-- Politiques RLS : `bookings` (chaque agence ne voit et ne modifie que ses propres données)
drop policy if exists "bookings_select_own_agency" on public.bookings;
create policy "bookings_select_own_agency"
  on public.bookings
  for select
  to authenticated
  using (
    exists (
      select 1 from public.agencies a
      where a.id = bookings.agency_id
        and a.owner_id = auth.uid()
    )
  );

drop policy if exists "bookings_insert_own_agency" on public.bookings;
create policy "bookings_insert_own_agency"
  on public.bookings
  for insert
  to authenticated
  with check (
    exists (
      select 1 from public.agencies a
      where a.id = bookings.agency_id
        and a.owner_id = auth.uid()
    )
  );

-- Insertion depuis le Configurateur 3D public au clic sur "Réserver sur WhatsApp" (statut 'requested' uniquement)
drop policy if exists "bookings_insert_public_whatsapp_request" on public.bookings;
create policy "bookings_insert_public_whatsapp_request"
  on public.bookings
  for insert
  to anon, authenticated
  with check (
    status = 'requested'
    and exists (
      select 1 from public.agencies a
      where a.id = bookings.agency_id
    )
  );

drop policy if exists "bookings_update_own_agency" on public.bookings;
create policy "bookings_update_own_agency"
  on public.bookings
  for update
  to authenticated
  using (
    exists (
      select 1 from public.agencies a
      where a.id = bookings.agency_id
        and a.owner_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.agencies a
      where a.id = bookings.agency_id
        and a.owner_id = auth.uid()
    )
  );

drop policy if exists "bookings_delete_own_agency" on public.bookings;
create policy "bookings_delete_own_agency"
  on public.bookings
  for delete
  to authenticated
  using (
    exists (
      select 1 from public.agencies a
      where a.id = bookings.agency_id
        and a.owner_id = auth.uid()
    )
  );