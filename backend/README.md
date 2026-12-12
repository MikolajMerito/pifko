# ShareMatch backend

Express API between the Expo app and Supabase/Qdrant. Supabase is the source of
truth; Qdrant holds the searchable copy of the catalog.

```text
app --(login, catalog, views)--> Supabase
app --(search, recommendations, writes + Bearer token)--> this API --> Supabase
                                                                  |
                                                                  +--> Qdrant
```

The Supabase secret key and the Qdrant API key live only here. The app uses the
publishable key, and RLS limits what it can read or write.

## Scripts

Run from the repository root.

| Command | What it does |
| --- | --- |
| `npm --prefix backend run dev` | Starts the API with `--watch` on port 3000 |
| `npm --prefix backend run check` | Syntax check of every `src/` file |
| `npm --prefix backend test` | All tests (`node --test`) |
| `npm --prefix backend run seed:listings` | Creates demo users, profiles and 80 listings, then syncs Qdrant |
| `npm --prefix backend run catalog:sql` | Regenerates `supabase/data/refresh-demo-catalog.sql` from the catalog |
| `npm --prefix backend run sync:listings` | Copies `listings` into Qdrant and creates indexes |
| `npm --prefix backend run db:check` | Read-only comparison of the live Supabase schema with the migrations |

## Environment

`backend/.env` (never committed, see `.env.example`):

| Variable | Purpose |
| --- | --- |
| `SUPABASE_URL` | Project URL |
| `SUPABASE_SECRET_KEY` | Secret key, bypasses RLS. Backend only |
| `SUPABASE_DB_URL` | Postgres connection string, used only by `db:check` |
| `QDRANT_URL` | Cluster URL |
| `QDRANT_API_KEY` | Cluster API key |
| `PORT` | API port, defaults to 3000 |
| `SEED_PASSWORD` | Password for the demo accounts created by the seed |

## Files

| File | Responsibility |
| --- | --- |
| `server.js` | Reads `PORT`, builds real clients, listens. No logic |
| `app.js` | Routes, validation, error and 404 handlers |
| `auth.js` | Bearer token verification, attaches `req.user` |
| `clients.js` | Supabase and Qdrant clients from the environment |
| `listing-input.js` | Listing validation, including optional availability dates |
| `listings.js` | Create, edit and Qdrant embedding/payload synchronization |
| `listing-points.js` | Embedding text, vector model, filterable payload |
| `points.js` | Embedding model, dimensions and E5 prefixes |
| `sync-listings.js` | Copies the catalog into Qdrant and defines payload indexes |
| `listing-search.js` | Semantic search and structured filters |
| `listing-recommendations.js` | Recommendations from user history |
| `reservations.js` | Price rules, date validation, conflicts, cancellation |
| `check-db.js` | Thin DB script that gathers rows and prints the audit |
| `db-checks.js` | Pure schema audit, including policies and ownership checks |
| `collection.js` | Qdrant batching and collection creation/validation |
| `scripts/catalog.js` | Demo owners and the 80-listing catalog (single source of truth) |
| `scripts/seed-listings.mjs` | Creates users, then inserts/updates the catalog and syncs Qdrant |
| `scripts/export-catalog-sql.mjs` | Generates the SQL refresh file from the catalog |

Rules live in pure functions; the IO around them is thin. The route tests use
small fakes, so they need no real token, Supabase project or Qdrant cluster.

## API

Errors are JSON with a stable `error` code; the app translates them into Polish.
Field-level validation adds a `problems` array.

### `GET /health`

```json
{ "ok": true }
```

### `POST /listings`

Headers: `Authorization: Bearer <Supabase access token>`.

Body: `title`, `description`, `type` (`item`/`service`), `category_id`, `price`,
`price_unit` (`day`/`hour`/`fixed`), `city`, and optional `available_from` /
`available_to` (`YYYY-MM-DD` or `null`).

Creates the row and its Qdrant vector in one request. If the vector cannot be
written, the row is removed.

### `PATCH /listings/:id`

Owner only. Accepts any of the create fields plus `status`
(`available`/`unavailable`/`archived`). Title or description changes re-embed
the listing; every other change updates the Qdrant payload without touching the
vector. If Qdrant fails, the database row is restored.

### `GET /listings/search`

Query: `q` (optional natural language), `city`, `category_id`, `max_price`,
`limit` (1–50, default 10). Without `q` it is a plain filtered catalog read.

### `GET /listings/recommendations`

Headers: token. Query: `limit` (1–50, default 10).

Uses the recent listing history as positive examples in Qdrant. Users with no
history get the most viewed listings (cold start). Unavailable listings and the
user's own listings are excluded.

### `POST /reservations`

Headers: token.

Body: `listing_id`, `start_date`, `end_date` (`YYYY-MM-DD`). The server computes
the price and rejects:

| Status | Code | Meaning |
| --- | --- | --- |
| `400` | `invalid_reservation` | Malformed id or dates |
| `403` | `own_listing` | The requester owns the listing |
| `404` | `not_found` | Missing listing |
| `409` | `unavailable` | Listing is paused or archived |
| `409` | `unavailable_dates` | Past dates or outside the listing's availability |
| `409` | `date_conflict` | An active reservation overlaps those dates |

The overlap precheck gives a friendly response; a database exclusion constraint
is the race-safe final guard and is mapped to `date_conflict` too.

### `PATCH /reservations/:id/cancel`

Headers: token. The requester or the listing owner may cancel a pending or
confirmed reservation. Returns the updated row.

## Tests

`npm --prefix backend test` uses Node's built-in runner, no framework.

| File | What it covers |
| --- | --- |
| `auth.test.js` | Token parsing, invalid tokens, Supabase failure |
| `listings.test.js` | Create/edit, embeddings, payload sync, rollback |
| `listing-points.test.js` | Point id, model, prefixes, payload contents |
| `listing-search.test.js` | Search filters, score order, empty results |
| `listing-recommendations.test.js` | History, cold start, exclusions |
| `reservations.test.js` | Prices, dates, conflicts, cancellation, history |
| `collection.test.js` | Qdrant batching, collection creation and dimension checks |
| `db-checks.test.js` | Schema audit, policies and column drift |

## Database and seeds

Migrations live in `supabase/migrations/` and are applied by a person, in
filename order. They create only the ShareMatch schema: profiles, categories,
listings, user history and reservations.

The hardening migration (`..._marketplace_hardening.sql`):

- creates a profile row through a trigger on `auth.users` and backfills existing
  accounts;
- adds the availability range check;
- adds the `btree_gist` exclusion constraint that prevents overlapping active
  reservations;
- revokes direct listing, reservation and profile writes from `anon` and
  `authenticated`, so the rules in Express cannot be bypassed.

After applying it, run `npm --prefix backend run db:check`. Exit code `0` means
the live schema matches the migrations.

Demo data is not a schema migration. `scripts/seed-listings.mjs` creates the
accounts and applies `scripts/catalog.js`. For an existing project, the generated
`supabase/data/refresh-demo-catalog.sql` updates the same catalog through the SQL
Editor. The seed syncs Qdrant itself at the end; after the SQL file, run
`sync:listings`.

If the Supabase project was created from an older version of this repository, it
may still contain the unused `items` and `interactions` tables from an earlier
demo. They are safe to remove with `supabase/optional/drop-legacy-demo.sql`; a
fresh project never creates them.
