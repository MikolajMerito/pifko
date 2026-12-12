-- Optional cleanup for a Supabase project created from an older version of this
-- repository. The ShareMatch app never reads these tables; they belong to a
-- removed demo from an earlier version.
--
-- A fresh project does not create them, so this file is not part of
-- supabase/migrations and never needs to be run there.
--
-- Running it deletes the old demo data. That data is not used by the app.

drop table if exists public.interactions;
drop table if exists public.items;
