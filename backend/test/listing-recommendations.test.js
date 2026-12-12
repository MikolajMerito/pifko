import assert from "node:assert/strict"
import { once } from "node:events"
import test from "node:test"

import { createApp } from "../src/app.js"
import { rankPopularListings } from "../src/listing-recommendations.js"

const USER = { id: "11111111-1111-1111-1111-111111111111" }
const AUTH = { authorization: "Bearer token" }

const LISTINGS = [
  { id: 1, title: "Wiertarka", status: "available", owner_id: "someone-else" },
  { id: 2, title: "Moja myjka", status: "available", owner_id: USER.id },
  { id: 3, title: "Namiot", status: "available", owner_id: "someone-else" },
  { id: 4, title: "Archiwum", status: "archived", owner_id: "someone-else" },
]

function fakeSupabase({ history = [], listings = LISTINGS } = {}) {
  return {
    auth: { getUser: async () => ({ data: { user: USER }, error: null }) },
    from(table) {
      const data = table === "listings" ? listings : history
      const builder = {
        eq() {
          return builder
        },
        order() {
          return builder
        },
        limit: async () => ({ data, error: null }),
        in: async (column, ids) => ({
          data: listings.filter((row) => ids.includes(row.id)),
          error: null,
        }),
        // The real PostgREST builder is awaitable at any point in the chain.
        then(resolve) {
          resolve({ data, error: null })
        },
      }
      return { select: () => builder }
    },
  }
}

function fakeQdrant(points) {
  const calls = []
  return {
    calls,
    async query(collection, request) {
      calls.push({ collection, request })
      return { points }
    },
  }
}

async function start(t, { supabase = fakeSupabase(), qdrant = fakeQdrant([]) } = {}) {
  const server = createApp({ supabase, qdrant }).listen(0, "127.0.0.1")
  t.after(() => server.close())
  await once(server, "listening")
  return `http://127.0.0.1:${server.address().port}`
}

test("requires a token", async (t) => {
  const base = await start(t)
  const response = await fetch(`${base}/listings/recommendations`)

  assert.equal(response.status, 401)
})

test("falls back to most viewed listings when there is no history", async (t) => {
  const qdrant = fakeQdrant([])
  const base = await start(t, { qdrant })

  const response = await fetch(`${base}/listings/recommendations`, { headers: AUTH })
  const body = await response.json()

  assert.equal(body.source, "popular")
  assert.equal(qdrant.calls.length, 0)
  // Own listing and the archived one are gone.
  assert.deepEqual(body.items.map((item) => item.id), [1, 3])
})

test("recommends from history, excluding own and already viewed listings", async (t) => {
  const qdrant = fakeQdrant([{ id: 3, score: 0.9 }])
  const supabase = fakeSupabase({ history: [{ listing_id: 1, action: "view" }] })
  const base = await start(t, { supabase, qdrant })

  const response = await fetch(`${base}/listings/recommendations`, { headers: AUTH })
  const body = await response.json()

  assert.equal(body.source, "qdrant")
  const { collection, request } = qdrant.calls[0]
  assert.equal(collection, "listings")
  assert.deepEqual(request.query.recommend, {
    positive: [1],
    negative: [],
    strategy: "average_vector",
  })
  assert.deepEqual(request.filter.must, [{ key: "status", match: { value: "available" } }])
  assert.deepEqual(request.filter.must_not, [
    { key: "owner_id", match: { value: USER.id } },
    { has_id: [1] },
  ])
  assert.deepEqual(body.items.map((item) => [item.id, item.score]), [[3, 0.9]])
})

test("rejects a malformed limit", async (t) => {
  const base = await start(t)
  const response = await fetch(`${base}/listings/recommendations?limit=abc`, { headers: AUTH })

  assert.equal(response.status, 400)
})

test("ranks popular listings by views and keeps a stable order", () => {
  const result = rankPopularListings(
    LISTINGS,
    [{ listing_id: 3 }, { listing_id: 3 }, { listing_id: 1 }],
    USER.id,
  )

  assert.deepEqual(result.map((item) => item.id), [3, 1])
})
