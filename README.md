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
- The project targets **Expo SDK 58**. If Expo Go says the project is incompatible, the phone's Expo Go is on a different SDK: update Expo Go, or align `expo` in `app/package.json` with `npx expo install --fix`.
- In OpenCode, ask the agent to run the `validate` skill before you commit, and use the `review` agent on your changes before merging.

## Verify the database

`npm --prefix backend run db:check` is read-only. It connects with `SUPABASE_DB_URL`, compares the live project with `supabase/migrations/` (both tables exist, the required columns are present, RLS is enabled, the expected policies are present) and prints the row counts.

- Exit code `0`: the project matches the migrations.
- Exit code `1`: the listed problems are what the migrations promise but the project lacks.
- Exit code `2`: `SUPABASE_DB_URL` is not set.

Run it after applying a migration, and whenever the app behaves as if a table or policy is missing.

TLS certificates are verified by default. If the check fails with a certificate error, either point `SUPABASE_DB_CA` at the pooler CA certificate, or set `DB_SSL_NO_VERIFY=1` for local development only — the script prints a warning when verification is skipped.

`db:check` compares more than table names: required columns, RLS being enabled, the expected policies, and the ownership predicates inside them. An extra anonymous policy on `interactions` is a failure, not a note.

## Moving to another machine

The project is a git repository, so GitHub is the easiest way to move it. A USB
stick works too; just do not copy `node_modules/`, `.expo/` or `dist/` — they are
rebuilt by `npm install`.

Supabase and Qdrant are cloud services, so **no data export is needed**: the
schema is in `supabase/migrations/`, the catalog is in the seed files, and the
Qdrant collection is already synced (100 points).

`.env` files are gitignored on purpose and must travel separately, through a
private channel, never in the repository.

On the new machine (Arch or Windows, the commands are the same):

1. Install Node.js 22 LTS and Git.
2. Clone the repository, or copy it from the USB stick.
3. `npm --prefix backend install` (and `npm --prefix app install` once `app/` exists).
4. Copy `backend/.env.example` to `backend/.env` and `app/.env.example` to `app/.env`, then fill in the values from your private copy.
5. Check it: `npm --prefix backend run check`, `npm --prefix backend test`, `npm --prefix backend run db:check`.
6. Start the API with `npm --prefix backend run dev` and Expo with `npx expo start` inside `app/`.

Only `app/.env` differs between machines: `EXPO_PUBLIC_API_URL` must be the LAN
IP of the machine running the backend. `backend/.env` is identical everywhere.

On Windows, use PowerShell — no WSL needed. Allow Node.js through the firewall
on the Private network profile, otherwise the phone cannot reach ports 3000 and
8081, and keep the clone path short (`C:\dev\recapp`).

Do not run `npm --prefix backend run sync` on the new machine unless the catalog
changed: the Qdrant collection is shared and already populated.

## Team rules

- Never commit `.env` files or paste keys into chat. Share them privately.
- Database changes are new files in `supabase/migrations/`, applied by one person.
- After the catalog changes, one person runs `npm --prefix backend run sync`.
