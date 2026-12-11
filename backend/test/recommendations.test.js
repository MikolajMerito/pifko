import assert from "node:assert/strict"
import { once } from "node:events"
import test from "node:test"

import { createApp } from "../src/app.js"

const USER = { id: "11111111-1111-1111-1111-111111111111" }
const AUTH = { authorization: "Bearer token" }

function fakeSupabase({ user = USER, rated = [], likes = [], items = [], ratingsError = null } = {}) {
  return {
    auth: { getUser: async () => ({ data: { user }, error: null }) },
    from(table) {
      if (table === "items") {
        // Mirrors the PostgREST builder: eq() narrows, order() resolves.
        return {
          select() {
            let filtered = items
            const builder = {
              eq(column, value) {
                if (column === "category") {
                  filtered = filtered.filter((item) => item.category === value)
                }
                return builder
              },
              order: async () => ({ data: filtered, error: null }),
            }
            return builder
          },
        }
      }
      return {
        select() {
          return {
            async eq(column) {
              if (ratingsError) return { data: null, error: ratingsError }
              if (column === "user_id") return { data: rated, error: null }
              if (column === "value") return { data: likes, error: null }
              return { data: [], error: null }
            },
          }
        },
      }
    },
  }
}

function fakeQdrant(points = [], failure = null) {
  const calls = []
  return {
    calls,
    async query(collection, request) {
      calls.push({ collection, request })
      if (failure) throw failure
      return { points }
    },
  }
}

async function start(t, { supabase = fakeSupabase(), qdrant = fakeQdrant() } = {}) {
  const server = createApp({ supabase, qdrant }).listen(0, "127.0.0.1")
  t.after(() => server.close())
  await once(server, "listening")
  return `http://127.0.0.1:${server.address().port}`
}

const POINTS = [
  { id: 5, score: 0.99, payload: { title: "Incepcja", category: "Sci-Fi" } },
  { id: 7, score: 0.81, payload: { title: "Matrix", category: "Sci-Fi" } },
]

test("refuses a request without a token and never asks Qdrant", async (t) => {
  const qdrant = fakeQdrant(POINTS)
  const base = await start(t, { qdrant })

  const response = await fetch(`${base}/recommendations`)

  assert.equal(response.status, 401)
  assert.deepEqual(await response.json(), { error: "missing_token" })
  assert.equal(qdrant.calls.length, 0)
})

test("rejects a limit that is not a small integer", async (t) => {
  const qdrant = fakeQdrant(POINTS)
  const base = await start(t, { qdrant })

  const response = await fetch(`${base}/recommendations?limit=abc`, { headers: AUTH })

  assert.equal(response.status, 400)
  assert.deepEqual(await response.json(), { error: "invalid_limit" })
  assert.equal(qdrant.calls.length, 0)
})

test("recommends from likes and never returns a rated item", async (t) => {
  const qdrant = fakeQdrant(POINTS)
  const supabase = fakeSupabase({ rated: [{ item_id: 5, value: 1 }, { item_id: 9, value: -1 }] })
  const base = await start(t, { supabase, qdrant })

  const response = await fetch(`${base}/recommendations`, { headers: AUTH })
  const body = await response.json()

  assert.equal(response.status, 200)
  assert.equal(body.source, "qdrant")
  assert.deepEqual(body.items.map((item) => item.id), [7])
  assert.equal(body.items[0].title, "Matrix")
  assert.equal(body.items[0].score, 0.81)

  const { collection, request } = qdrant.calls[0]
  assert.equal(collection, "items")
  assert.deepEqual(request.query.recommend, {
    positive: [5],
    negative: [9],
    strategy: "average_vector",
  })
  assert.deepEqual(request.filter.must_not, [{ has_id: [5, 9] }])
  assert.equal(request.limit, 10)
})

test("applies the category filter when the app asks for one", async (t) => {
  const qdrant = fakeQdrant(POINTS)
  const supabase = fakeSupabase({ rated: [{ item_id: 5, value: 1 }] })
  const base = await start(t, { supabase, qdrant })

  await fetch(`${base}/recommendations?category=Sci-Fi`, { headers: AUTH })

  assert.deepEqual(qdrant.calls[0].request.filter.must, [
    { key: "category", match: { value: "Sci-Fi" } },
  ])
})

test("falls back to the most liked items for a user with no likes", async (t) => {
  const qdrant = fakeQdrant(POINTS)
  const supabase = fakeSupabase({
    rated: [],
    likes: [{ item_id: 3 }, { item_id: 3 }, { item_id: 1 }],
    items: [
      { id: 1, title: "Miś" },
      { id: 3, title: "Incepcja" },
    ],
  })
  const base = await start(t, { supabase, qdrant })

  const response = await fetch(`${base}/recommendations`, { headers: AUTH })
  const body = await response.json()

  assert.equal(response.status, 200)
  assert.equal(body.source, "popular")
  assert.deepEqual(body.items.map((item) => item.id), [3, 1])
  assert.equal(qdrant.calls.length, 0)
})

test("reports a ratings failure instead of recommending blind", async (t) => {
  const qdrant = fakeQdrant(POINTS)
  const supabase = fakeSupabase({ ratingsError: { message: "permission denied" } })
  const base = await start(t, { supabase, qdrant })

  const response = await fetch(`${base}/recommendations`, { headers: AUTH })

  assert.equal(response.status, 500)
  assert.deepEqual(await response.json(), { error: "ratings_unavailable" })
  assert.equal(qdrant.calls.length, 0)
})

test("turns a Qdrant failure into a 500 instead of a hanging request", async (t) => {
  const qdrant = fakeQdrant([], new Error("cluster paused"))
  const supabase = fakeSupabase({ rated: [{ item_id: 5, value: 1 }] })
  const base = await start(t, { supabase, qdrant })

  const response = await fetch(`${base}/recommendations`, { headers: AUTH })

  assert.equal(response.status, 500)
  assert.deepEqual(await response.json(), { error: "internal" })
})

test("cold start never returns an item the user disliked", async (t) => {
  const qdrant = fakeQdrant(POINTS)
  const supabase = fakeSupabase({
    rated: [{ item_id: 1, value: -1 }],
    likes: [],
    items: [
      { id: 1, title: "Miś" },
      { id: 2, title: "Matrix" },
    ],
  })
  const base = await start(t, { supabase, qdrant })

  const response = await fetch(`${base}/recommendations`, { headers: AUTH })
  const body = await response.json()

  assert.equal(body.source, "popular")
  assert.deepEqual(body.items.map((item) => item.id), [2])
  assert.equal(qdrant.calls.length, 0)
})

test("cold start honours the category filter", async (t) => {
  const supabase = fakeSupabase({
    rated: [],
    likes: [{ item_id: 2 }],
    items: [
      { id: 1, title: "Matrix", category: "Sci-Fi" },
      { id: 2, title: "Lśnienie", category: "Horror" },
    ],
  })
  const base = await start(t, { supabase, qdrant: fakeQdrant(POINTS) })

  const response = await fetch(`${base}/recommendations?category=Sci-Fi`, { headers: AUTH })
  const body = await response.json()

  assert.equal(body.source, "popular")
  assert.deepEqual(body.items.map((item) => item.id), [1])
})
