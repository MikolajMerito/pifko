# Recommendation app: team setup

## Once per person

1. Accept the Supabase invitation from your email within 24 hours (and the Qdrant Cloud one, if you got it).
2. Install Node.js 22 LTS, Git and OpenCode 2.x. Put Expo Go on your phone and create a free Expo account.
3. Clone the repository, then install dependencies: `npm --prefix backend install` and `npm --prefix app install`.
4. Copy `backend/.env.example` to `backend/.env` and `app/.env.example` to `app/.env`, then fill in the values. Supabase keys are under Project Settings, API Keys; `SUPABASE_DB_URL` is under Project Settings, Database, Connection string (Session pooler); the Qdrant URL and key come from the project owner through a private channel.
5. Start OpenCode in the repository root and sign in to the Supabase MCP once: `opencode mcp auth supabase`.
6. Log in to Expo in both places: `npx expo login` in the terminal and in the Expo Go app.

## Every day

- `npm --prefix backend run dev` starts the API.
- `npx expo start` inside `app/` shows the QR code for Expo Go.
- In OpenCode, ask the agent to run the `validate` skill before you commit, and use the `review` agent on your changes before merging.

## Verify the database

`npm --prefix backend run db:check` is read-only. It connects with `SUPABASE_DB_URL`, compares the live project with `supabase/migrations/` (both tables exist, the required columns are present, RLS is enabled, the expected policies are present) and prints the row counts.

- Exit code `0`: the project matches the migrations.
- Exit code `1`: the listed problems are what the migrations promise but the project lacks.
- Exit code `2`: `SUPABASE_DB_URL` is not set.

Run it after applying a migration, and whenever the app behaves as if a table or policy is missing.

TLS certificates are verified by default. If the check fails with a certificate error, either point `SUPABASE_DB_CA` at the pooler CA certificate, or set `DB_SSL_NO_VERIFY=1` for local development only — the script prints a warning when verification is skipped.

`db:check` compares more than table names: required columns, RLS being enabled, the expected policies, and the ownership predicates inside them. An extra anonymous policy on `interactions` is a failure, not a note.

## Team rules

- Never commit `.env` files or paste keys into chat. Share them privately.
- Database changes are new files in `supabase/migrations/`, applied by one person.
- After the catalog changes, one person runs `npm --prefix backend run sync`.
