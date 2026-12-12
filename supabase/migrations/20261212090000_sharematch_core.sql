-- ShareMatch core: user profiles, categories and listings.
-- The film demo tables (items, interactions) stay in place; new work uses listings.
-- A listing is either a physical item for rent or a small local service.

create table if not exists public.users (
  id         uuid primary key references auth.users (id) on delete cascade,
  email      text        not null,
  name       text        not null default '',
  city       text        not null default '',
  rating     numeric(3,2) not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.categories (
  id   bigint generated always as identity primary key,
  name text not null unique
);

create table if not exists public.listings (
  id             bigint generated always as identity primary key,
  owner_id       uuid         not null references public.users (id) on delete cascade,
  category_id    bigint       not null references public.categories (id),
  type           text         not null check (type in ('item', 'service')),
  title          text         not null,
  description    text         not null,
  price          numeric(10,2) not null check (price >= 0),
  price_unit     text         not null default 'day' check (price_unit in ('day', 'hour', 'fixed')),
  city           text         not null,
  status         text         not null default 'available' check (status in ('available', 'unavailable', 'archived')),
  available_from date,
  available_to   date,
  created_at     timestamptz not null default now()
);

create index if not exists listings_owner_id_idx on public.listings (owner_id);
create index if not exists listings_category_id_idx on public.listings (category_id);
create index if not exists listings_city_idx on public.listings (city);

-- Profiles are readable by signed-in users (a listing shows its owner's name,
-- city and rating), but only the owner can write their own profile.
alter table public.users enable row level security;

drop policy if exists "users_read" on public.users;
create policy "users_read" on public.users
  for select to authenticated using (true);

drop policy if exists "users_own_insert" on public.users;
create policy "users_own_insert" on public.users
  for insert to authenticated with check ((select auth.uid()) = id);

drop policy if exists "users_own_update" on public.users;
create policy "users_own_update" on public.users
  for update to authenticated
  using ((select auth.uid()) = id) with check ((select auth.uid()) = id);

drop policy if exists "users_own_delete" on public.users;
create policy "users_own_delete" on public.users
  for delete to authenticated using ((select auth.uid()) = id);

-- Categories are a fixed, read-only vocabulary.
alter table public.categories enable row level security;

drop policy if exists "categories_read" on public.categories;
create policy "categories_read" on public.categories
  for select to anon, authenticated using (true);

-- Listings are a public catalog; only the owner can create or change them.
alter table public.listings enable row level security;

drop policy if exists "listings_read" on public.listings;
create policy "listings_read" on public.listings
  for select to anon, authenticated using (true);

drop policy if exists "listings_own_insert" on public.listings;
create policy "listings_own_insert" on public.listings
  for insert to authenticated with check ((select auth.uid()) = owner_id);

drop policy if exists "listings_own_update" on public.listings;
create policy "listings_own_update" on public.listings
  for update to authenticated
  using ((select auth.uid()) = owner_id) with check ((select auth.uid()) = owner_id);

drop policy if exists "listings_own_delete" on public.listings;
create policy "listings_own_delete" on public.listings
  for delete to authenticated using ((select auth.uid()) = owner_id);

grant select on public.users to authenticated;
grant insert, update, delete on public.users to authenticated;
grant select on public.categories to anon, authenticated;
grant select on public.listings to anon, authenticated;
grant insert, update, delete on public.listings to authenticated;

-- Category vocabulary, safe to run again.
insert into public.categories (name)
values
  ('Narzędzia'),
  ('Ogród'),
  ('Kemping'),
  ('Elektronika'),
  ('Sport'),
  ('Transport'),
  ('Imprezy'),
  ('Usługi')
on conflict (name) do nothing;
