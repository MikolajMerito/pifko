-- user_history: what a user viewed, reserved or liked. Recommendations read this
-- later. Append-only: no update or delete policies.

create table if not exists public.user_history (
  id         bigint generated always as identity primary key,
  user_id    uuid        not null references public.users (id) on delete cascade,
  listing_id bigint      not null references public.listings (id) on delete cascade,
  action     text        not null check (action in ('view', 'reserve', 'like')),
  created_at timestamptz not null default now()
);

create index if not exists user_history_user_id_idx on public.user_history (user_id);
create index if not exists user_history_listing_id_idx on public.user_history (listing_id);

alter table public.user_history enable row level security;

drop policy if exists "user_history_own_read" on public.user_history;
create policy "user_history_own_read"
  on public.user_history
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "user_history_own_insert" on public.user_history;
create policy "user_history_own_insert"
  on public.user_history
  for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

grant select, insert on public.user_history to authenticated;
