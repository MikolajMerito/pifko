import assert from "node:assert/strict"
import { once } from "node:events"
import test from "node:test"

import { createApp } from "../src/app.js"

const USER = { id: "11111111-1111-1111-1111-111111111111" }
const OTHER = { id: "22222222-2222-2222-2222-222222222222" }
const AUTH = { authorization: "Bearer token" }

const EXISTING = {
  id: 7,
  owner_id: USER.id,
  category_id: 1,
  type: "item",
  title: "Myjka ciśnieniowa",
  description: "Myjka do czyszczenia tarasu.",
  price: 40,
  price_unit: "day",
  city: "Gdańsk",
  status: "available",
}

const VALID_BODY = {
  title: "Projektor",
  description: "Projektor do kina domowego z HDMI.",
  type: "item",
  category_id: 4,
  price: 60,
  price_unit: "day",
  city: "Sopot",
}

function fakeSupabase({ user = USER, listing = EXISTING } = {}) {
  const state = { inserted: null, updated: null, deleted: false }
  return {
    state,
    auth: { getUser: async () => ({ data: { user }, error: null }) },
    from() {
      return {
        insert(row) {
          state.inserted = row
          return {
            select: () => ({
              single: async () => ({ data: { ...row, id: 21, status: "available" }, error: null }),
            }),
          }
        },
        select() {
          return {
            eq: () => ({
              maybeSingle: async () => ({ data: listing, error: null }),
            }),
          }
        },
        update(patch) {
          state.updated = patch
          return {
            eq: () => ({
              select: () => ({
                single: async () => ({ data: { ...listing, ...patch }, error: null }),
              }),
            }),
          }
        },
        delete() {
          state.deleted = true
          return { eq: async () => ({ error: null }) }
        },
      }
    },
  }
}

function fakeQdrant(failure = null) {
  const upserts = []
  return {
    upserts,
    async upsert(collection, body) {
      if (failure) throw failure
      upserts.push({ collection, body })
      return {}
    },
  }
}

async function start(t, { supabase = fakeSupabase(), qdrant = fakeQdrant() } = {}) {
  const server = createApp({ supabase, qdrant }).listen(0, "127.0.0.1")
  t.after(() => server.close())
  await once(server, "listening")
  return `http://127.0.0.1:${server.address().port}`
}

test("creating a listing requires a token", async (t) => {
  const base = await start(t)
  const response = await fetch(`${base}/listings`, { method: "POST" })

  assert.equal(response.status, 401)
})

test("rejects an incomplete listing with field-level problems", async (t) => {
  const qdrant = fakeQdrant()
  const base = await start(t, { qdrant })

  const response = await fetch(`${base}/listings`, {
    method: "POST",
    headers: { ...AUTH, "content-type": "application/json" },
    body: JSON.stringify({ title: "Projektor" }),
  })
  const body = await response.json()

  assert.equal(response.status, 400)
  assert.equal(body.error, "invalid_listing")
  assert.ok(body.problems.includes("description is required"))
  assert.ok(body.problems.includes("city is required"))
  assert.equal(qdrant.upserts.length, 0)
})

test("creates the listing and its embedding in one request", async (t) => {
  const qdrant = fakeQdrant()
  const supabase = fakeSupabase()
  const base = await start(t, { supabase, qdrant })

  const response = await fetch(`${base}/listings`, {
    method: "POST",
    headers: { ...AUTH, "content-type": "application/json" },
    body: JSON.stringify(VALID_BODY),
  })
  const body = await response.json()

  assert.equal(response.status, 201)
  assert.equal(body.listing.id, 21)
  assert.equal(supabase.state.inserted.owner_id, USER.id)

  assert.equal(qdrant.upserts.length, 1)
  assert.equal(qdrant.upserts[0].collection, "listings")
  const [point] = qdrant.upserts[0].body.points
  assert.equal(point.id, 21)
  assert.match(point.vector.text, /^passage: Projektor\./)
})

test("removes the listing if the embedding cannot be written", async (t) => {
  const qdrant = fakeQdrant(new Error("cluster paused"))
  const supabase = fakeSupabase()
  const base = await start(t, { supabase, qdrant })

  const response = await fetch(`${base}/listings`, {
    method: "POST",
    headers: { ...AUTH, "content-type": "application/json" },
    body: JSON.stringify(VALID_BODY),
  })

  assert.equal(response.status, 500)
  assert.equal(supabase.state.deleted, true)
})

test("editing someone else's listing is forbidden", async (t) => {
  const base = await start(t, { supabase: fakeSupabase({ user: OTHER }) })

  const response = await fetch(`${base}/listings/7`, {
    method: "PATCH",
    headers: { ...AUTH, "content-type": "application/json" },
    body: JSON.stringify({ price: 50 }),
  })

  assert.equal(response.status, 403)
  assert.deepEqual(await response.json(), { error: "forbidden" })
})

test("editing a missing listing returns 404", async (t) => {
  const base = await start(t, { supabase: fakeSupabase({ listing: null }) })

  const response = await fetch(`${base}/listings/7`, {
    method: "PATCH",
    headers: { ...AUTH, "content-type": "application/json" },
    body: JSON.stringify({ price: 50 }),
  })

  assert.equal(response.status, 404)
})

test("re-embeds when the description changes", async (t) => {
  const qdrant = fakeQdrant()
  const base = await start(t, { qdrant })

  const response = await fetch(`${base}/listings/7`, {
    method: "PATCH",
    headers: { ...AUTH, "content-type": "application/json" },
    body: JSON.stringify({ description: "Myjka do elewacji i kostki." }),
  })

  assert.equal(response.status, 200)
  assert.equal(qdrant.upserts.length, 1)
  assert.match(qdrant.upserts[0].body.points[0].vector.text, /elewacji/)
})

test("does not re-embed when only the price changes", async (t) => {
  const qdrant = fakeQdrant()
  const base = await start(t, { qdrant })

  const response = await fetch(`${base}/listings/7`, {
    method: "PATCH",
    headers: { ...AUTH, "content-type": "application/json" },
    body: JSON.stringify({ price: 55 }),
  })

  assert.equal(response.status, 200)
  assert.equal(qdrant.upserts.length, 0)
})

test("rejects a malformed listing id", async (t) => {
  const base = await start(t)

  const response = await fetch(`${base}/listings/abc`, {
    method: "PATCH",
    headers: { ...AUTH, "content-type": "application/json" },
    body: JSON.stringify({ price: 55 }),
  })

  assert.equal(response.status, 400)
  assert.deepEqual(await response.json(), { error: "invalid_item_id" })
})
