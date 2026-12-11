# Recommendation app: agent guide

A mobile app that recommends items (for example films) based on what the user liked. It is a class project: keep it small, readable and ready to demo.

## Stack and data flow

- `app/`: React Native with Expo (TypeScript), opened in Expo Go. Talks to Supabase directly for login, the catalog and ratings, and to the backend for recommendations.
- `backend/`: Express (plain JavaScript, ES modules, Node 22). Checks the user's Supabase token, reads ratings from Supabase, queries Qdrant, returns JSON.
- Supabase: Postgres and Auth, the source of truth. Tables `items` and `interactions` (`value` 1 = like, -1 = dislike), protected by RLS.
- Qdrant Cloud: collection `items`, one point per item with the same ID as `items.id`, 384-dimension vectors, Cosine distance. Vectors come from Qdrant Cloud Inference (model and dimension constants in `backend/src/points.js`).
- Recommendations: Qdrant `query` with `recommend: { positive: liked IDs, negative: disliked IDs }`. A user with no likes gets the most liked items (cold start).

## Commands

Run everything from the repository root.

| Command | What it does | Who runs it |
| --- | --- | --- |
| `npm --prefix backend run dev` | Starts the API on port 3000 | A person |
| `npm --prefix backend run sync` | Copies `items` from Supabase into Qdrant (writes to the shared cluster) | A person, or you after asking |
| `npm --prefix backend run db:check` | Read-only check that the live schema matches the migrations | You, after a migration is applied |
| `npm --prefix backend run check` | Syntax check of the backend | You |
| `npm --prefix backend test` | Backend unit and route tests (`node --test`) | You |
| `npm --prefix app run typecheck` | `tsc --noEmit` for the app | You |
| `npm --prefix app run lint` | `expo lint` for the app | You |
| `npx expo start` (inside `app/`) | Dev server and QR code for Expo Go | A person |

Never start long-running servers yourself (`expo start`, `npm run dev`). Ask the person to run them and paste the output.

## Rules

1. Secrets: never read, print or search `.env` files; learn variable names from `.env.example`. The app may use only `EXPO_PUBLIC_*` variables and the Supabase publishable key. The Supabase secret key and the Qdrant API key live only in `backend/.env`.
2. Schema changes are new SQL files in `supabase/migrations/` (see the `supabase-migration` skill). Every new table gets RLS and explicit policies.
3. `items.id` is also the Qdrant point ID. Never add a separate ID mapping.
4. Changing the embedding model changes the vector size: the collection must be recreated and synced again. Ask before doing it.
5. Do not upgrade the Expo SDK: it must match the Expo Go version in the app stores. Add packages with `npx expo install <package>` inside `app/`, not `npm install`.
6. Keep it small: no new frameworks (state managers, ORMs, UI kits) unless the person asks for one.
7. Text shown in the app is in Polish.
8. Before saying a task is done, run the `validate` skill and report what passed and what failed.

## Tools in this project

- Supabase MCP (read-only, this project only): list tables, run read-only SQL, check security advisors (missing RLS), generate TypeScript types.
- `qdrant_info`: point count, vector settings and sample payloads of a Qdrant collection. Use it when recommendations are empty or look wrong.
- `db:check`: read-only comparison of the live schema with `supabase/migrations/`. Use it after a migration is applied; it never writes.
- `review` agent: read-only review of changes before they are merged.
