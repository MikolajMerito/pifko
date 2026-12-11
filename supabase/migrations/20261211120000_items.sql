-- Items: the catalog a user can rate and get recommendations for.
-- items.id is also the Qdrant point id, so it is never mapped anywhere else.

create table if not exists public.items (
  id         bigint      generated always as identity primary key,
  title      text        not null,
  year       integer     not null,
  overview   text        not null default '',
  created_at timestamptz not null default now(),
  constraint items_title_year_key unique (title, year)
);

-- The catalog is readable by everyone and written only by the service role
-- (seed and Qdrant sync), which bypasses RLS.
alter table public.items enable row level security;

drop policy if exists "items_public_read" on public.items;
create policy "items_public_read"
  on public.items
  for select
  to anon, authenticated
  using (true);

grant select on public.items to anon, authenticated;
