import assert from "node:assert/strict"
import { once } from "node:events"
import test from "node:test"

import { createApp } from "../src/app.js"

const ROWS = [
  { id: 2, title: "Myjka ciśnieniowa", city: "Gdańsk", category_id: 1, price: 40, status: "available" },
  { id: 4, title: "Projektor HD", city: "Sopot", category_id: 4, price: 60, status: "available" },
]

function fakeSupabase(rows = ROWS) {
  const calls = []
  return {
    calls,
    from() {
      const builder = {
        eq(column, value) {
          calls.push(["eq", column, value])
          return builder
        },
        lte(column, value) {
          calls.push(["lte", column, value])
          return builder
        },
        order() {
          return { limit: async () => ({ data: rows, error: null }) }
        },
        in: async (column, ids) => ({ data: rows.filter((row) => ids.includes(row.id)), error: null }),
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

test("without q it reads Supabase and never calls Qdrant", async (t) => {
  const supabase = fakeSupabase()
  const qdrant = fakeQdrant([])
  const base = await start(t, { supabase, qdrant })

  const response = await fetch(`${base}/listings/search?city=Gdańsk`)
  const body = await response.json()

  assert.equal(response.status, 200)
  assert.equal(body.items.length, 2)
  assert.equal(qdrant.calls.length, 0)
  assert.deepEqual(supabase.calls, [
    ["eq", "status", "available"],
    ["eq", "city", "Gdańsk"],
  ])
})

test("with q it embeds the text and applies structured filters", async (t) => {
  const qdrant = fakeQdrant([
    { id: 4, score: 0.9 },
    { id: 2, score: 0.8 },
  ])
  const base = await start(t, { qdrant })

  const response = await fetch(
    `${base}/listings/search?q=${encodeURIComponent("czyszczenie tarasu")}&city=Gdańsk&category_id=1&max_price=50`,
  )
  const body = await response.json()

  assert.equal(response.status, 200)
  const { collection, request } = qdrant.calls[0]
  assert.equal(collection, "listings")
  assert.deepEqual(request.query, {
    text: "query: czyszczenie tarasu",
    model: "intfloat/multilingual-e5-small",
  })
  assert.deepEqual(request.filter.must, [
    { key: "status", match: { value: "available" } },
    { key: "city", match: { value: "Gdańsk" } },
    { key: "category_id", match: { value: 1 } },
    { key: "price", range: { lte: 50 } },
  ])

  // Full records come from Supabase, in Qdrant's score order.
  assert.deepEqual(
    body.items.map((item) => [item.id, item.title, item.score]),
    [
      [4, "Projektor HD", 0.9],
      [2, "Myjka ciśnieniowa", 0.8],
    ],
  )
})

test("an empty semantic result returns an empty list without a second query", async (t) => {
  const qdrant = fakeQdrant([])
  const supabase = fakeSupabase()
  const base = await start(t, { supabase, qdrant })

  const response = await fetch(`${base}/listings/search?q=kosmos`)
  const body = await response.json()

  assert.deepEqual(body, { items: [] })
  assert.equal(supabase.calls.length, 0)
})

test("rejects a malformed category filter", async (t) => {
  const base = await start(t)
  const response = await fetch(`${base}/listings/search?category_id=abc`)

  assert.equal(response.status, 400)
  assert.deepEqual(await response.json(), { error: "invalid_filter" })
})

test("rejects a negative price filter", async (t) => {
  const base = await start(t)
  const response = await fetch(`${base}/listings/search?max_price=-5`)

  assert.equal(response.status, 400)
  assert.deepEqual(await response.json(), { error: "invalid_filter" })
})

test("rejects a malformed limit", async (t) => {
  const base = await start(t)
  const response = await fetch(`${base}/listings/search?limit=abc`)

  assert.equal(response.status, 400)
  assert.deepEqual(await response.json(), { error: "invalid_limit" })
})
