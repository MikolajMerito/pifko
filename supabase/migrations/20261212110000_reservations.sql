-- Reservations: a requester books one listing for a date range. The listing's
-- owner is reached through listings.owner_id, so both sides can see the row.

create table if not exists public.reservations (
  id           bigint generated always as identity primary key,
  listing_id   bigint       not null references public.listings (id) on delete cascade,
  requester_id uuid         not null references public.users (id) on delete cascade,
  start_date   date         not null,
  end_date     date         not null,
  price        numeric(10,2) not null check (price >= 0),
  status       text         not null default 'pending' check (status in ('pending', 'confirmed', 'cancelled')),
  created_at   timestamptz  not null default now(),
  check (end_date >= start_date)
);

create index if not exists reservations_requester_id_idx on public.reservations (requester_id);
create index if not exists reservations_listing_id_idx on public.reservations (listing_id);

alter table public.reservations enable row level security;

-- Requester and listing owner can read and update (confirm / cancel).
drop policy if exists "reservations_parties_read" on public.reservations;
create policy "reservations_parties_read"
  on public.reservations
  for select
  to authenticated
  using (
    (select auth.uid()) = requester_id
    or (select auth.uid()) in (
      select owner_id from public.listings where id = listing_id
    )
  );

drop policy if exists "reservations_own_insert" on public.reservations;
create policy "reservations_own_insert"
  on public.reservations
  for insert
  to authenticated
  with check ((select auth.uid()) = requester_id);

drop policy if exists "reservations_parties_update" on public.reservations;
create policy "reservations_parties_update"
  on public.reservations
  for update
  to authenticated
  using (
    (select auth.uid()) = requester_id
    or (select auth.uid()) in (
      select owner_id from public.listings where id = listing_id
    )
  )
  with check (
    (select auth.uid()) = requester_id
    or (select auth.uid()) in (
      select owner_id from public.listings where id = listing_id
    )
  );

grant select, insert, update on public.reservations to authenticated;
