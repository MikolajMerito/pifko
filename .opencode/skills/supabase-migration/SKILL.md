---
name: supabase-migration
description: Write a change to the shared Supabase database as a new SQL migration file with RLS. Use whenever a table, column, index, policy or function has to change.
---

# Supabase migration

The Supabase project is shared by the whole team, so schema changes are files in git that a person applies.

1. Check the current schema first: Supabase MCP `list_tables`, or the files in `supabase/migrations/`.
2. Create `supabase/migrations/<YYYYMMDDHHMMSS>_<short_name>.sql` with a UTC timestamp and a snake_case name. Never edit a migration that was already applied; write a new one.
3. In the file:
   - New entities: `id bigint generated always as identity primary key` (Qdrant reuses these IDs).
   - `alter table ... enable row level security;` for every new table.
   - One policy per operation (`select`, `insert`, `update`, `delete`) with `to anon, authenticated` or `to authenticated`, and `(select auth.uid()) = user_id` for ownership checks.
   - `if not exists` / `if exists` where it makes the file safe to run twice.
4. Do not apply the file yourself. Tell the person to apply it the way the team chose, and use the same way every time:
   - SQL Editor in the Supabase dashboard: paste the file and run it, or
   - Supabase CLI: `npx supabase db push` (one-time setup: `npx supabase login`, then `npx supabase link --project-ref feeqonjthtfwyofhsyiq`).
5. After it is applied, run the Supabase MCP `get_advisors` check and fix any security warning in a new migration.
6. If the change affects what the backend reads or what goes into Qdrant, update `backend/src` and remind the person to run `npm --prefix backend run sync`.
