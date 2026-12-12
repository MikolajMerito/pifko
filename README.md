# ShareMatch

ShareMatch is a small mobile marketplace for borrowing things and hiring local
services. People publish offers, browse the catalog, search it in natural
language, get recommendations based on what they viewed, and reserve an item for
a date range.

The project is a class assignment built around four required technologies:
**React Native (Expo)**, **Express**, **Supabase** and **Qdrant**.

## Table of contents

- [Features](#features)
- [Architecture](#architecture)
- [Technologies](#technologies)
- [Repository structure](#repository-structure)
- [Prerequisites](#prerequisites)
- [Installation](#installation)
- [Supabase setup](#supabase-setup)
- [Qdrant setup](#qdrant-setup)
- [Configuration](#configuration)
- [Demo data](#demo-data)
- [Running the project](#running-the-project)
- [Using the app](#using-the-app)
- [HTTP API](#http-api)
- [Database schema](#database-schema)
- [Checks and tests](#checks-and-tests)
- [Working in a team](#working-in-a-team)
- [Troubleshooting](#troubleshooting)
- [Security notes](#security-notes)

## Features

- E-mail and password accounts through Supabase Auth.
- Catalog of items and services, split into eight categories.
- Polish-language mobile UI with five tabs: **Odkrywaj**, **Szukaj**,
  **Moje oferty**, **Rezerwacje**, **Profil**.
- Semantic search with Qdrant Cloud Inference and structured filters (city,
  category, maximum price).
- Personalized recommendations from the user's view history, with a
  most-viewed fallback for new accounts.
- Listing management: create, edit, pause and archive your own offers.
- Reservations with server-computed price, availability checks and protection
  against overlapping bookings.
- Row Level Security in Supabase and a backend that keeps Qdrant in sync.

Not implemented (outside the assignment scope): payments and reviews.

## Architecture

```text
Expo app --(login, catalog, views, reservation list)--> Supabase
Expo app --(search, recommendations, writes + Bearer token)--> Express
                                                                 |
                                                                 +--> Supabase (secret key)
                                                                 |
                                                                 +--> Qdrant Cloud
```

1. The app signs in with Supabase Auth and receives an access token.
2. Public catalog reads go straight to Supabase (PostgREST), limited by RLS.
3. Listing writes, search, recommendations and reservations go through Express.
4. Express verifies the Supabase token, validates the request, computes prices
   and writes with the server-side secret key.
5. Listing text is embedded by Qdrant Cloud Inference and stored in the
   `listings` collection, so search and recommendations stay current.

The two secret keys (Supabase secret key and Qdrant API key) exist only in
`backend/.env` and never reach the app.

## Technologies

| Layer | Technology | Version | Role |
| --- | --- | --- | --- |
| Mobile app | React Native + Expo + Expo Router | Expo SDK 58, RN 0.88, React 19 | Android/iOS client, opened in Expo Go |
| Language | TypeScript | 6.0 | Type checking in the app |
| API | Node.js + Express | Node 22, Express 5 | Auth check, validation, pricing, writes, search |
| Database and auth | Supabase | Postgres + Auth + PostgREST | Source of truth, accounts, RLS |
| Vectors | Qdrant Cloud | JS client 1.20 | Semantic search and recommendations |
| Embeddings | Qdrant Cloud Inference | `intfloat/multilingual-e5-small` | 384-dimension multilingual vectors |

### React Native and Expo

The app lives in `app/` and uses **Expo SDK 58**, so it runs in the store version
of **Expo Go** without a custom native build.

- **Expo Router** provides file-based navigation. Route files are under
  `app/src/app/`; `_layout.tsx` files define the auth gate, the tab bar and
  stack screens.
- **Screens:** `(tabs)/index.tsx` (Odkrywaj), `(tabs)/search.tsx` (Szukaj),
  `(tabs)/mine.tsx` (Moje oferty), `(tabs)/reservations.tsx` (Rezerwacje),
  `(tabs)/profile.tsx` (Profil), plus `listing/[id].tsx`, `listing/new.tsx` and
  `listing/edit/[id].tsx`.
- **Data access:** the app talks to Supabase directly for login, the catalog and
  view history, and to Express for writes, search and recommendations.
- **Shared code:** `app/src/lib/` contains the Supabase client, the API client,
  types and Polish error messages. The `@/*` path alias maps to `app/src/*`.
- **UI:** plain React Native components, no UI kit or state manager. All visible
  text is Polish.

### Express

The backend lives in `backend/` and is plain JavaScript (ES modules) on Node 22.

- **No ORM and no database driver for normal requests.** It uses the Supabase
  JS client with the secret key, which bypasses RLS.
- `auth.js` verifies the `Authorization: Bearer <token>` header with Supabase and
  attaches `req.user`.
- `listing-input.js` and `reservations.js` contain the rules as pure functions;
  the routes stay thin.
- `listings.js` writes a listing and its Qdrant point, re-embeds when the title or
  description changes, and rolls back the database row if Qdrant fails.
- `listing-search.js` and `listing-recommendations.js` build Qdrant queries.
- `sync-listings.js` copies the catalog into Qdrant and creates payload indexes.
- `db-checks.js` is a read-only schema audit used by `db:check`.

Route tests use small fakes, so they need no live Supabase or Qdrant.

### Supabase

Supabase is the source of truth and handles authentication.

- **Postgres tables:** `users` (profiles), `categories`, `listings`,
  `user_history` and `reservations`.
- **Auth:** e-mail and password. A trigger on `auth.users` creates the matching
  `public.users` row at registration, and the hardening migration backfills
  existing accounts.
- **RLS:** every table is protected. Profiles are readable by signed-in users;
  listings and categories are public; history is private to its owner;
  reservations are visible to the two parties.
- **Direct writes are revoked** for `anon` and `authenticated` on listings,
  reservations and profiles by
  `supabase/migrations/20261212120000_marketplace_hardening.sql`. Listing and
  reservation changes therefore have to go through Express, where ownership,
  pricing and dates are checked. The backend secret key is not affected.
- **Overlap protection:** a `btree_gist` exclusion constraint rejects overlapping
  active reservations even if two requests arrive at the same time.
- **Keys:** the publishable key is safe in the app; the secret key belongs only in
  `backend/.env`.

Migrations are applied by hand, in filename order, through the Supabase SQL
Editor. They are written to be safe to run again.

### Qdrant

Qdrant stores one vector per listing for semantic search and recommendations.

- **Collection:** `listings`.
- **Vector:** 384 dimensions, Cosine distance.
- **Point ID:** the same value as `listings.id`; there is no separate mapping.
- **Text:** title + description, embedded by **Qdrant Cloud Inference** with
  `intfloat/multilingual-e5-small`.
- **Payload:** title, description, type, price, price unit, city, status,
  category ID and owner ID. These fields are filtered, never embedded.
- **Indexes:** `category_id`, `city`, `status`, `price`, `owner_id`. Qdrant Cloud
  strict mode rejects filters on unindexed fields.
- **E5 prefixes:** documents are embedded with `passage: ` and queries with
  `query: ` (constants in `backend/src/points.js`).
- **Search:** a text query is embedded by Cloud Inference and filtered by city,
  category and maximum price.
- **Recommendations:** the user's viewed listing IDs are positive examples in a
  Qdrant `query`; the user's own, unavailable and already viewed listings are
  excluded. A user with no history gets the most viewed listings.

`sync:listings` creates the collection and indexes when missing and refuses to
write into a collection whose vector size does not match the model. Changing the
embedding model means recreating the collection and syncing again.

## Repository structure

```text
app/
  src/
    app/              Expo Router routes
      (tabs)/         Odkrywaj, Szukaj, Moje oferty, Rezerwacje, Profil
      listing/        details, create and edit screens
    components/       shared list, row and form
    lib/              Supabase client, API client, types, messages
  app.json            Expo configuration (SDK 58, ShareMatch)
backend/
  src/                Express app, validation, search, Qdrant sync
  scripts/            demo catalog, seed and SQL exporter
  test/               node:test suites
supabase/
  migrations/         marketplace schema, policies and hardening
  data/               generated demo-catalog refresh SQL
  optional/           optional cleanup for older projects
```

## Prerequisites

- **Node.js 22.9 or newer** (22 LTS recommended) and npm
- **Git**
- A free **Supabase** account and project
- A free **Qdrant Cloud** account and cluster
- **Expo Go** on an Android or iOS phone (SDK 58)
- Computer and phone on the same Wi-Fi or hotspot

## Installation

```bash
git clone <repository-url> sharematch
cd sharematch
npm --prefix backend install
npm --prefix app install
```

The repository has no root `package.json`; every command uses
`npm --prefix backend ...` or `npm --prefix app ...` from the repository root.

## Supabase setup

1. Create a project at [database.new](https://database.new). Save the database
   password somewhere safe.
2. Open **SQL Editor** and run every file in `supabase/migrations/` **in filename
   order**. Each file is a separate query. They are safe to run twice.
3. Open **Authentication -> Providers -> Email**:
   - Keep email sign-up enabled.
   - For a class demo, disable **Confirm email** so new accounts can sign in
     immediately. If you leave it enabled, each user must click the confirmation
     link before the first login.
4. Copy from **Project Settings -> API**:
   - Project URL
   - Publishable key
5. Copy from **Project Settings -> Database -> Connection string -> Session
   pooler** the connection string. It is only needed for `db:check`.

The migrations create `users`, `categories`, `listings`, `user_history` and
`reservations`, add RLS and policies, and install the reservation overlap
constraint.

If the project came from an older version of this repository, it may still
contain unused `items` and `interactions` tables. They can be removed with
`supabase/optional/drop-legacy-demo.sql`; the app never reads them.

## Qdrant setup

1. Create a free cluster at [cloud.qdrant.io](https://cloud.qdrant.io).
2. Copy the cluster URL and API key.
3. No manual collection setup is needed: `npm --prefix backend run sync:listings`
   creates the `listings` collection (384 dimensions, Cosine) and its payload
   indexes.

The cluster must allow **Cloud Inference** with the multilingual E5 model. The
model name and vector size are constants in `backend/src/points.js`.

## Configuration

Create the two environment files from the examples:

```bash
cp backend/.env.example backend/.env
cp app/.env.example app/.env
```

On PowerShell:

```powershell
Copy-Item backend/.env.example backend/.env
Copy-Item app/.env.example app/.env
```

### `backend/.env`

| Variable | Purpose |
| --- | --- |
| `SUPABASE_URL` | Supabase project URL |
| `SUPABASE_SECRET_KEY` | Secret key. Backend only; bypasses RLS |
| `SUPABASE_DB_URL` | Postgres connection string, used only by `db:check` |
| `QDRANT_URL` | Qdrant cluster URL |
| `QDRANT_API_KEY` | Qdrant API key |
| `SEED_PASSWORD` | Password for the demo accounts created by the seed |
| `PORT` | API port, default `3000` |

`DB_SSL_NO_VERIFY=1` and `SUPABASE_DB_CA` are optional `db:check` settings.

### `app/.env`

| Variable | Purpose |
| --- | --- |
| `EXPO_PUBLIC_SUPABASE_URL` | Same project URL |
| `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Publishable key, safe in the app |
| `EXPO_PUBLIC_API_URL` | Address of the computer running Express, reachable from the phone |

`EXPO_PUBLIC_API_URL` must be a LAN address such as `http://192.168.1.23:3000`.
`localhost` means the phone itself, so it does not work in Expo Go.

Never commit `.env` files; they are ignored by Git.

## Demo data

```bash
npm --prefix backend run seed:listings
```

The seed creates five confirmed demo accounts, their profiles and **80 Polish
listings** across eight categories, then synchronizes the catalog into Qdrant.
The demo password is the value of `SEED_PASSWORD`.

Demo accounts: `anna@example.com`, `piotr@example.com`, `karolina@example.com`,
`marek@example.com`, `julia@example.com`.

The seed is safe to run again: existing users are reused (their password is reset
to `SEED_PASSWORD`), existing listings are updated in place, and missing ones are
added.

The catalog lives in `backend/scripts/catalog.js`. To apply it to an existing
project without re-running the seed, run
`supabase/data/refresh-demo-catalog.sql` in the SQL Editor, then:

```bash
npm --prefix backend run sync:listings
```

After editing the catalog, regenerate the SQL file with
`npm --prefix backend run catalog:sql`.

## Running the project

### 1. Start the backend

```bash
npm --prefix backend run dev
```

The API listens on port 3000. Check it on the computer:

```bash
curl http://localhost:3000/health
```

It returns `{"ok":true}`.

Find the computer's LAN IP with `ipconfig` (Windows) or `ifconfig` (macOS/Linux).
Open `http://<LAN-IP>:3000/health` in the phone's browser. If it fails, allow
Node.js through the firewall on the **Private** network profile for ports `3000`
and `8081`.

### 2. Start the app

```bash
cd app
npx expo start
```

Scan the QR code with Expo Go. The phone and computer must be on the same
network. If Expo Go reports an incompatible SDK, update Expo Go from the store;
the project targets SDK 58.

Useful checks from the same terminal:

```bash
npx expo start -c   # clear the Metro cache
npx expo-doctor     # dependency and config check
```

## Using the app

1. Register a new account and fill in **Profil** (name and city).
2. Open **Odkrywaj**, browse a few listings, then pull to refresh to see
   recommendations based on that activity.
3. Open **Szukaj**, tap an example hint (for example `namiot dla 4 osób`) or type
   your own query, then add a city or price filter.
4. Open a listing, choose dates and reserve it. The price is computed by the
   backend.
5. Sign in as another user, open **Moje oferty**, create an offer, then edit or
   pause it.
6. Return to the first account and check **Rezerwacje**; cancel the booking from
   there.

Reservations are rejected when the listing is paused, the dates are in the past
or outside the listing's availability, or another active reservation overlaps
them.

## HTTP API

All errors are JSON with a stable `error` code; the app translates them to Polish.
Field-level validation adds a `problems` array.

| Method | Path | Auth | Purpose |
| --- | --- | --- | --- |
| `GET` | `/health` | No | Liveness check |
| `GET` | `/listings/search` | No | Search by `q`, `city`, `category_id`, `max_price`, `limit` |
| `GET` | `/listings/recommendations` | Bearer | Personalized listings for the current user |
| `POST` | `/listings` | Bearer | Create a listing and its Qdrant embedding |
| `PATCH` | `/listings/:id` | Bearer | Edit your listing; re-embed on text changes |
| `POST` | `/reservations` | Bearer | Book a listing for `start_date` and `end_date` |
| `PATCH` | `/reservations/:id/cancel` | Bearer | Cancel your reservation |

The detailed backend reference (validation rules, error codes, file layout) is in
[`backend/README.md`](backend/README.md).

## Database schema

| Table | Purpose |
| --- | --- |
| `users` | Profile for each account: e-mail, name, city, rating |
| `categories` | Fixed category vocabulary (Narzędzia, Ogród, Kemping, Elektronika, Sport, Transport, Imprezy, Usługi) |
| `listings` | Offers with owner, category, type, title, description, price, price unit, city, status, availability |
| `user_history` | Which listings a user viewed; used for recommendations |
| `reservations` | Booking of a listing by a user for a date range, with server-computed price |

Every table has RLS enabled and explicit policies. Listing and reservation writes
go through Express, not PostgREST.

## Checks and tests

Run from the repository root:

| Command | What it checks |
| --- | --- |
| `npm --prefix backend run check` | Backend syntax |
| `npm --prefix backend test` | Backend unit and route tests |
| `npm --prefix backend run db:check` | Live schema against the migrations (read-only) |
| `npm --prefix app run typecheck` | App TypeScript |
| `npm --prefix app run lint` | App lint |
| `npx expo-doctor` (inside `app/`) | Expo dependency and config health |

`db:check` needs `SUPABASE_DB_URL`. Exit code `0` means the live schema matches
the migrations.

## Working in a team

People who only use the app do **not** need a Supabase organization invitation.
They register inside the app, and their accounts live in Supabase Auth.

If a teammate runs Expo on their own computer, send them only the three public
values from `app/.env`:

- `EXPO_PUBLIC_SUPABASE_URL`
- `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
- `EXPO_PUBLIC_API_URL`

Everyone else can scan the QR code from the owner's computer without receiving
any values. Only trusted backend developers need `backend/.env`; share secrets
through a password manager, never in Git or a group chat.

On iOS, each person should sign in to Expo Go and the Expo CLI with **their own
Expo account**. Do not share an Expo password.

## Troubleshooting

| Symptom | Likely cause |
| --- | --- |
| `Network request failed` in the app | `EXPO_PUBLIC_API_URL` is `localhost`, the phone is on another network, or the firewall blocks port 3000 |
| Login says invalid credentials | The account does not exist, or e-mail confirmation is enabled and was not completed |
| Search returns nothing | Qdrant was not synced, or the collection has the wrong vector size; check `backend/.env` |
| Recommendations are only "popular" | The user has no view history yet |
| `date_conflict` | Another active reservation overlaps those dates |
| `unavailable_dates` | Dates are in the past or outside the listing's availability |
| `db:check` exits with `2` | `SUPABASE_DB_URL` is missing |
| Expo Go says the project is incompatible | Expo Go is not on SDK 58; update it |
| Changes to listing text are not searchable | The database changed but Qdrant did not; run `npm --prefix backend run sync:listings` |

## Security notes

- The Supabase publishable key is public by design; RLS protects the data.
- `SUPABASE_SECRET_KEY` and `QDRANT_API_KEY` never leave the backend.
- Listing and reservation writes go through Express. Direct PostgREST writes are
  revoked by the hardening migration.
- Users can edit only their own profile's name and city; rating is not
  user-written.
- `.env` files are ignored and must never be committed or pasted into chat.

---

This repository contains only the ShareMatch marketplace. Add a license file if
the repository is published publicly.
