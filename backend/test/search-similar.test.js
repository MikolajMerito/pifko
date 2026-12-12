import assert from "node:assert/strict"
import { once } from "node:events"
import test from "node:test"

import { createApp } from "../src/app.js"

const POINTS = [{ id: 7, score: 0.9, payload: { title: "Matrix", category: "Sci-Fi" } }]

function fakeQdrant(points = POINTS) {
  const calls = []
  return {
    calls,
    async query(collection, request) {
      calls.push({ collection, request })
      return { points }
    },
  }
}

async function start(t, qdrant) {
  // Neither route touches Supabase, so an empty stub is enough.
  const server = createApp({ supabase: {}, qdrant }).listen(0, "127.0.0.1")
  t.after(() => server.close())
  await once(server, "listening")
  return `http://127.0.0.1:${server.address().port}`
}

test("similar rejects an id that is not a positive integer", async (t) => {
  const qdrant = fakeQdrant()
  const base = await start(t, qdrant)

  for (const id of ["abc", "0", "-3", "1.5"]) {
    const response = await fetch(`${base}/items/${id}/similar`)
    assert.equal(response.status, 400, id)
    assert.deepEqual(await response.json(), { error: "invalid_item_id" })
  }
  assert.equal(qdrant.calls.length, 0)
})

test("similar asks for neighbours and excludes the item itself", async (t) => {
  const qdrant = fakeQdrant()
  const base = await start(t, qdrant)

  const response = await fetch(`${base}/items/7/similar`)
  const body = await response.json()

  assert.equal(response.status, 200)
  assert.deepEqual(body.items, [{ id: 7, score: 0.9, title: "Matrix", category: "Sci-Fi" }])

  const { collection, request } = qdrant.calls[0]
  assert.equal(collection, "items")
  assert.equal(request.query, 7)
  assert.deepEqual(request.filter, { must_not: [{ has_id: [7] }] })
  assert.equal(request.limit, 5)
})

test("similar accepts a limit", async (t) => {
  const qdrant = fakeQdrant()
  const base = await start(t, qdrant)

  await fetch(`${base}/items/7/similar?limit=2`)

  assert.equal(qdrant.calls[0].request.limit, 2)
})

test("search without text returns an empty list and never calls Qdrant", async (t) => {
  const qdrant = fakeQdrant()
  const base = await start(t, qdrant)

  for (const path of ["/search", "/search?q=", "/search?q=%20%20"]) {
    const response = await fetch(`${base}${path}`)
    assert.equal(response.status, 200)
    assert.deepEqual(await response.json(), { items: [] })
  }
  assert.equal(qdrant.calls.length, 0)
})

test("search embeds the text with the E5 query prefix", async (t) => {
  const qdrant = fakeQdrant()
  const base = await start(t, qdrant)

  const response = await fetch(`${base}/search?q=${encodeURIComponent("podróże w kosmosie")}`)

  assert.equal(response.status, 200)
  assert.deepEqual(qdrant.calls[0].request.query, {
    text: "query: podróże w kosmosie",
    model: "intfloat/multilingual-e5-small",
  })
  assert.equal(qdrant.calls[0].request.limit, 10)
})

test("search rejects a bad limit", async (t) => {
  const qdrant = fakeQdrant()
  const base = await start(t, qdrant)

  const response = await fetch(`${base}/search?q=kosmos&limit=abc`)

  assert.equal(response.status, 400)
  assert.deepEqual(await response.json(), { error: "invalid_limit" })
  assert.equal(qdrant.calls.length, 0)
})
