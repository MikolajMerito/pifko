# Backend

Express API between the Expo app and the two data services. Supabase is the
source of truth; Qdrant only ever sees a copy of the catalog plus the user's
likes and dislikes.

```text
app --(login, catalog, ratings)--> Supabase
app --(recommendations + Bearer token)--> this API --> Supabase (ratings)
                                          |
                                          +--> Qdrant (vectors, recommend)
```

The Supabase secret key and the Qdrant API key live here only. The app uses the
publishable key, and RLS limits what it can touch.

## Scripts

Run from the repository root.

| Command | What it does |
| --- | --- |
| `npm --prefix backend run dev` | Starts the API with `--watch` on port 3000 |
| `npm --prefix backend run check` | Syntax check of every `src/` file |
| `npm --prefix backend test` | All tests (`node --test`) |
| `npm --prefix backend run db:check` | Read-only comparison of the live Supabase schema with the migrations |
| `npm --prefix backend run sync` | Copies `items` into Qdrant: creates the collection, indexes `category`, upserts in batches |
| `npm --prefix backend run smoke` | Live end-to-end test against a running API: test user, sign-in, cold start, three likes, recommendations |

## Environment

`backend/.env` (never committed, see `.env.example`):

| Variable | Purpose |
| --- | --- |
| `SUPABASE_URL` | Project URL |
| `SUPABASE_SECRET_KEY` | Secret key, bypasses RLS. Backend only |
| `SUPABASE_DB_URL` | Postgres connection string, used only by `db:check` |
| `QDRANT_URL` | Cluster URL, needed for recommendations and sync |
| `QDRANT_API_KEY` | Cluster API key |
| `PORT` | API port, defaults to 3000 |

## Files

| File | Responsibility |
| --- | --- |
| `server.js` | Reads `PORT`, builds real clients, listens. No logic |
| `app.js` | Routes, validation, error and 404 handlers |
| `auth.js` | Bearer token verification, attaches `req.user` |
| `clients.js` | Supabase and Qdrant clients from the environment |
| `points.js` | Embedding model, dimensions, prefixes, `toPoint()`, `toItem()` |
| `recommend.js` | Pure helpers: split likes/dislikes, drop rated items |
| `popular.js` | Cold start: rank by like count, fall back to first items |
| `check-db.js` | Thin DB script: gathers rows, prints, sets the exit code |
| `db-checks.js` | Pure schema audit used by `check-db.js` |

Everything with rules in it is a pure function; the IO around it is thin. That is
why the tests need no server, no token and no live Qdrant.

## API

Errors are JSON with a stable `error` code; the app decides how to phrase them
in Polish.

### `GET /health`

```json
{ "ok": true }
```

### `GET /recommendations`

Headers: `Authorization: Bearer <Supabase access token>`.

Query: `limit` (1–50, default 10), `category` (optional).

```json
{
  "source": "qdrant",
  "items": [{ "id": 7, "score": 0.81, "title": "Matrix", "category": "Sci-Fi" }]
}
```

Behaviour:

- No token or a token Supabase rejects → `401` with `missing_token` / `invalid_token`.
- `limit=abc` or out of range → `400` with `invalid_limit`.
- Ratings cannot be read → `500` with `ratings_unavailable`.
- The user has at least one like → `source: "qdrant"`. Likes become `positive`,
  dislikes become `negative`, strategy `average_vector`. Already rated ids are
  excluded twice: in the Qdrant filter and in `dropRated()`.
- The user has no likes → `source: "popular"`: items they have not rated, most liked first, honouring `category`. Items nobody liked fill the rest of the list, so the fallback never returns something the user disliked.
- Any other failure → `500` with `internal`.

### `GET /items/:id/similar`

Query: `limit` (1–50, default 5). No token required; the catalog is public.

Nearest neighbours of the point with that id, excluding the point itself.
`id` must be a positive integer, otherwise `400` with `invalid_item_id`.

### `GET /search?q=`

Query: `q` (text), `limit` (1–50, default 10). No token required.

Empty or whitespace-only `q` returns `{ "items": [] }` without calling Qdrant.
Otherwise Qdrant Cloud Inference embeds the text with the same model as sync,
prefixed `query: ` (E5 models distinguish queries from passages).

## Tests

`npm --prefix backend test`, Node's built-in runner, no framework.

| File | What it covers |
| --- | --- |
| `auth.test.js` | Token parsing, invalid tokens, Supabase failure → 500 |
| `recommend.test.js` | Like/dislike splitting, exclusion of rated ids |
| `points.test.js` | Point id, model, prefixes, payload contents |
| `popular.test.js` | Ranking, exclusions, limits, stable tie order |
| `recommendations.test.js` | Every route branch with fake Supabase and Qdrant |
| `health.test.js` | `/health` and unknown routes |
| `db-checks.test.js` | The schema audit, including column drift |
| `seeds.test.js` | Seed files: counts, collisions, categories, description length |

The fakes are deliberately small: they mimic only the calls the code makes.

## Database and seeds

Migrations live in `supabase/migrations/` and are applied by a person through
the SQL Editor, in filename order, **once**. Seeds are idempotent
(`on conflict (title, year) do nothing`), but the schema migrations are not
re-runnable: the rename in `...0003` would fail a second time, and the first
seed file still refers to the column that migration renames. On a fresh
database, run the whole chain in order.

Current chain:

| File | Effect |
| --- | --- |
| `...0000_items.sql` | `items` table, public read policy |
| `...0001_interactions.sql` | Ratings, own-row policies, `updated_at` trigger |
| `...0002_seed_items.sql` | First 40 films |
| `...0003_items_description_category.sql` | `description`, `category`, `image_url` |
| `...0004_seed_items_more.sql` | 30 more films with categories |
| `...0005_seed_items_final.sql` | Another 30, catalog reaches 100 |

After applying any of them, run `db:check`. Exit code 0 means the live schema
matches the migrations.
