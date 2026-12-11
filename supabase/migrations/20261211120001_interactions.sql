-- Interactions: one row per user and item, value 1 = like, -1 = dislike.
-- The primary key is the natural key (user_id, item_id), so a user can rate
-- an item once and re-rating is an update.

create table if not exists public.interactions (
  user_id    uuid        not null references auth.users (id) on delete cascade,
  item_id    bigint      not null references public.items (id) on delete cascade,
  value      smallint    not null check (value in (-1, 1)),
  updated_at timestamptz not null default now(),
  primary key (user_id, item_id)
);

create index if not exists interactions_user_id_idx on public.interactions (user_id);

-- Keep updated_at truthful even if a client forgets to send it.
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists interactions_set_updated_at on public.interactions;
create trigger interactions_set_updated_at
  before update on public.interactions
  for each row execute function public.set_updated_at();

-- Users see and change only their own rows.
alter table public.interactions enable row level security;

drop policy if exists "interactions_own_read" on public.interactions;
create policy "interactions_own_read"
  on public.interactions
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "interactions_own_insert" on public.interactions;
create policy "interactions_own_insert"
  on public.interactions
  for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "interactions_own_update" on public.interactions;
create policy "interactions_own_update"
  on public.interactions
  for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "interactions_own_delete" on public.interactions;
create policy "interactions_own_delete"
  on public.interactions
  for delete
  to authenticated
  using ((select auth.uid()) = user_id);

grant select, insert, update, delete on public.interactions to authenticated;
