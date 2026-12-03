-- Table profiles liée à auth.users
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  is_pro boolean not null default false,
  stripe_customer_id text,
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

create policy "Users can read own profile"
  on public.profiles for select
  using (auth.uid() = id);

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.profiles (id, email)
  values (new.id, new.email)
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- Sauvegarde des prépas (réservée aux comptes PRO)
create table if not exists public.builds (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  car_slug text not null,
  selection jsonb not null,
  total_budget integer not null,
  created_at timestamptz not null default now()
);

alter table public.builds enable row level security;

create policy "Pro users manage own builds"
  on public.builds for all
  using (
    auth.uid() = user_id
    and exists (
      select 1 from public.profiles p where p.id = auth.uid() and p.is_pro = true
    )
  )
  with check (
    auth.uid() = user_id
    and exists (
      select 1 from public.profiles p where p.id = auth.uid() and p.is_pro = true
    )
  );