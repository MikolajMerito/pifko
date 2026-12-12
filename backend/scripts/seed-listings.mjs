// Seeds ShareMatch sample data: five owners (real auth users, because
// listings.owner_id references them), their profiles, and the demo catalog.
//
// Safe to run again: existing users keep their account but their password is
// reset to SEED_PASSWORD. Existing listings are updated in place (matched by
// title, or by the title they had before a rename) and missing ones are added.
// The catalog is synchronized into Qdrant at the end, so changes are searchable
// without a second command.
//
//   SEED_PASSWORD=... npm --prefix backend run seed:listings

import { createQdrantClient, createSupabaseClient } from "../src/clients.js"
import { syncListings } from "../src/sync-listings.js"
import { LISTINGS, OWNERS } from "./catalog.js"

const SUPABASE_URL = process.env.SUPABASE_URL
const SECRET = process.env.SUPABASE_SECRET_KEY
const PASSWORD = process.env.SEED_PASSWORD

if (!SUPABASE_URL || !SECRET) {
  console.error("SUPABASE_URL and SUPABASE_SECRET_KEY are required in backend/.env")
  process.exit(2)
}

if (!PASSWORD) {
  console.error("SEED_PASSWORD is required: it becomes the password of the demo accounts.")
  console.error("  SEED_PASSWORD=... npm --prefix backend run seed:listings")
  process.exit(2)
}

async function call(path, { method = "GET", body, prefer } = {}) {
  const response = await fetch(`${SUPABASE_URL}${path}`, {
    method,
    headers: {
      apikey: SECRET,
      authorization: `Bearer ${SECRET}`,
      "content-type": "application/json",
      ...(prefer ? { prefer } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  const text = await response.text()
  try {
    return { status: response.status, json: JSON.parse(text) }
  } catch {
    return { status: response.status, json: { raw: text } }
  }
}

async function findUserId(email) {
  const response = await call("/auth/v1/admin/users?page=1&per_page=1000")
  if (response.status >= 400) return null
  const users = Array.isArray(response.json) ? response.json : response.json?.users
  if (!Array.isArray(users)) return null
  const match = users.find(
    (user) => String(user.email ?? "").toLowerCase() === email.toLowerCase(),
  )
  return match?.id ?? null
}

async function ownerId({ email, name, city }) {
  // Admin API creates a confirmed user. A duplicate e-mail is reported as 422
  // or with code email_exists, depending on the GoTrue version.
  const created = await call("/auth/v1/admin/users", {
    method: "POST",
    body: { email, password: PASSWORD, email_confirm: true, user_metadata: { name } },
  })
  const duplicate =
    created.status === 422 ||
    created.json?.code === "email_exists" ||
    created.json?.error_code === "email_exists"

  // Accounts created by an older seed keep their old password. Reset it so the
  // documented SEED_PASSWORD always works for the demo accounts.
  if (duplicate) {
    const existingId = await findUserId(email)
    if (!existingId) throw new Error(`Could not find the existing user ${email}`)

    const updated = await call(`/auth/v1/admin/users/${existingId}`, {
      method: "PUT",
      body: { password: PASSWORD, email_confirm: true, user_metadata: { name } },
    })
    if (updated.status >= 400) {
      throw new Error(`Could not reset the password for ${email}: ${JSON.stringify(updated.json)}`)
    }
  } else if (created.status >= 400) {
    throw new Error(`Could not create ${email}: ${JSON.stringify(created.json)}`)
  }

  const login = await call("/auth/v1/token?grant_type=password", {
    method: "POST",
    body: { email, password: PASSWORD },
  })
  const id = login.json?.user?.id
  if (!id) throw new Error(`Could not sign in as ${email}`)

  const profile = await call("/rest/v1/users", {
    method: "POST",
    body: { id, email, name, city },
    prefer: "resolution=merge-duplicates,return=minimal",
  })
  if (profile.status >= 400) throw new Error(`Profile for ${email}: ${JSON.stringify(profile.json)}`)

  return id
}

async function listingId(owner, title) {
  const existing = await call(
    `/rest/v1/listings?select=id&owner_id=eq.${owner}&title=eq.${encodeURIComponent(title)}`,
  )
  return existing.json?.[0]?.id ?? null
}

const categories = await call("/rest/v1/categories?select=id,name")
const categoryId = new Map((categories.json ?? []).map((row) => [row.name, row.id]))

const owners = new Map()
for (const owner of OWNERS) {
  owners.set(owner.email, await ownerId(owner))
}
console.log(`owners ready: ${OWNERS.map((owner) => owner.email).join(", ")}`)

let inserted = 0
let updated = 0
for (const listing of LISTINGS) {
  const owner = owners.get(listing.owner)
  const category = categoryId.get(listing.category)
  if (!category) throw new Error(`Unknown category ${listing.category}`)

  const fields = {
    category_id: category,
    type: listing.type,
    title: listing.title,
    description: listing.description,
    price: listing.price,
    price_unit: listing.price_unit,
    city: listing.city,
  }

  // Look for the new title first, then the title before a rename. This makes a
  // second run update the row it renamed instead of inserting a duplicate.
  const existingId =
    (await listingId(owner, listing.title)) ??
    (listing.previousTitle ? await listingId(owner, listing.previousTitle) : null)

  if (existingId === null) {
    const result = await call("/rest/v1/listings", {
      method: "POST",
      body: { owner_id: owner, ...fields },
      prefer: "return=minimal",
    })
    if (result.status >= 400) throw new Error(`${listing.title}: ${JSON.stringify(result.json)}`)
    inserted += 1
  } else {
    const result = await call(`/rest/v1/listings?id=eq.${existingId}`, {
      method: "PATCH",
      body: fields,
      prefer: "return=minimal",
    })
    if (result.status >= 400) throw new Error(`${listing.title}: ${JSON.stringify(result.json)}`)
    updated += 1
  }
}

console.log(
  `inserted ${inserted}, updated ${updated} (${LISTINGS.length} in the catalog)`,
)

// A listing inserted straight into PostgREST has no vector yet. Without this the
// demo data exists in Supabase but semantic search returns nothing.
await syncListings(createSupabaseClient(), createQdrantClient())
