-- Marketplace hardening: profiles, availability, race-safe bookings and
-- write-through-Express rules.
--
-- Apply once, in filename order, through the Supabase SQL Editor or
-- `npx supabase db push`. The file is safe to run twice.
--
-- Why writes are revoked: the app already creates and edits listings through
-- Express, which checks ownership, pricing and dates. Direct PostgREST writes
-- would bypass those rules. The backend uses the secret key, so it is not
-- affected by these grants.

-- 1. A profile for every account ------------------------------------------------
-- Until now public.users appeared only when someone saved the Profile screen.
-- Without the row, history, listing creation and reservations all fail.

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.users (id, email, name, city)
  values (
    new.id,
    coalesce(new.email, ''),
    coalesce(new.raw_user_meta_data ->> 'name', ''),
    ''
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Existing accounts that registered before the trigger.
insert into public.users (id, email, name, city)
select
  u.id,
  coalesce(u.email, ''),
  coalesce(u.raw_user_meta_data ->> 'name', ''),
  ''
from auth.users u
where not exists (select 1 from public.users p where p.id = u.id)
on conflict (id) do nothing;

-- 2. Availability must be a real range ------------------------------------------

update public.listings
set available_to = null
where available_from is not null
  and available_to is not null
  and available_to < available_from;

alter table public.listings drop constraint if exists listings_availability_range;
alter table public.listings add constraint listings_availability_range
  check (
    available_from is null
    or available_to is null
    or available_to >= available_from
  );

-- 3. One active reservation per listing and date --------------------------------
-- The Express precheck gives a friendly 409; this constraint is the race-safe
-- final guard when two requests arrive at the same time.

create extension if not exists btree_gist;

-- Cancel older duplicates first so the constraint can be created on live data.
update public.reservations r
set status = 'cancelled'
where r.status in ('pending', 'confirmed')
  and exists (
    select 1
    from public.reservations o
    where o.listing_id = r.listing_id
      and o.id < r.id
      and o.status in ('pending', 'confirmed')
      and daterange(o.start_date, o.end_date, '[]')
          && daterange(r.start_date, r.end_date, '[]')
  );

alter table public.reservations drop constraint if exists reservations_no_overlap;
alter table public.reservations add constraint reservations_no_overlap
  exclude using gist (
    listing_id with =,
    daterange(start_date, end_date, '[]') with &&
  )
  where (status in ('pending', 'confirmed'));

-- 4. Listing writes go through Express ------------------------------------------
-- The RLS policies stay in place as defence in depth, but the app roles no longer
-- have table-level write grants.

revoke insert, update, delete on public.listings from anon, authenticated;

-- 5. Reservation writes go through Express --------------------------------------
-- Creating, confirming and cancelling need server-side price and ownership
-- checks. Reading stays available to the requester and the listing owner.

revoke insert, update, delete on public.reservations from anon, authenticated;

-- 6. Profiles: only the display fields are editable by their owner -------------
-- email is copied from auth, rating is not user-controlled, and a missing row is
-- now impossible because the trigger creates it at registration.

revoke insert, update, delete on public.users from anon, authenticated;
grant update (name, city) on public.users to authenticated;
