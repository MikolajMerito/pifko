// Writes supabase/data/refresh-demo-catalog.sql from scripts/catalog.js.
//
// The SQL file is what a person runs in the Supabase SQL Editor to refresh the
// demo catalog on an existing project. Keeping it generated means the seed and
// the SQL file always describe the same listings.
//
//   npm --prefix backend run catalog:sql

import { mkdirSync, writeFileSync } from "node:fs"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"

import { LISTINGS } from "./catalog.js"

const scriptDir = dirname(fileURLToPath(import.meta.url))
const target = join(scriptDir, "..", "..", "supabase", "data", "refresh-demo-catalog.sql")

// SQL string literal: double every single quote, keep the rest as-is.
function q(value) {
  return `'${String(value).replaceAll("'", "''")}'`
}

const rows = LISTINGS.map((listing) => {
  const previous = listing.previousTitle ? q(listing.previousTitle) : "null"
  return `  (${[
    q(listing.owner),
    q(listing.category),
    q(listing.type),
    q(listing.title),
    previous,
    q(listing.description),
    Number(listing.price).toFixed(2),
    q(listing.price_unit),
    q(listing.city),
  ].join(", ")})`
}).join(",\n")

const sql = `-- ShareMatch demo catalog refresh.
--
-- Run in the Supabase SQL Editor on an existing demo project, after
-- \`npm --prefix backend run seed:listings\` has created the five demo accounts
-- and the eight categories. A fresh project gets this data from the seed
-- itself; this file updates a project that already has the old demo listings.
--
-- What it does:
--   1. updates listings whose title is still the old one (matched per owner),
--   2. adds listings that do not exist yet,
--   3. leaves the owner's status (available/unavailable/archived) untouched.
--
-- Safe to run more than once. It does not touch Qdrant: afterwards run
-- \`npm --prefix backend run sync:listings\`.
--
-- Generated from backend/scripts/catalog.js. Do not edit by hand; run
-- \`npm --prefix backend run catalog:sql\` instead.

begin;

drop table if exists pg_temp.catalog_seed;
create temp table catalog_seed (
  owner_email    text           not null,
  category       text           not null,
  type           text           not null,
  title          text           not null,
  previous_title text,
  description    text           not null,
  price          numeric(10, 2) not null,
  price_unit     text           not null,
  city           text           not null
) on commit drop;

insert into catalog_seed
  (owner_email, category, type, title, previous_title, description, price, price_unit, city)
values
${rows};

update public.listings l
set category_id = c.id,
    type        = s.type,
    title       = s.title,
    description = s.description,
    price       = s.price,
    price_unit  = s.price_unit,
    city        = s.city
from catalog_seed s
join public.users u      on lower(u.email) = lower(s.owner_email)
join public.categories c on c.name = s.category
where l.owner_id = u.id
  and (l.title = s.title or l.title = s.previous_title);

insert into public.listings
  (owner_id, category_id, type, title, description, price, price_unit, city)
select u.id, c.id, s.type, s.title, s.description, s.price, s.price_unit, s.city
from catalog_seed s
join public.users u      on lower(u.email) = lower(s.owner_email)
join public.categories c on c.name = s.category
where not exists (
  select 1
  from public.listings l
  where l.owner_id = u.id
    and l.title = s.title
);

select
  (select count(*) from public.listings)                    as listings_total,
  (select count(*) from public.listings
    where status = 'available')                             as available_total,
  (select count(*) from catalog_seed)                       as catalog_rows;

commit;
`

mkdirSync(dirname(target), { recursive: true })
writeFileSync(target, sql)

console.log(`Wrote ${target} (${LISTINGS.length} listings)`)
