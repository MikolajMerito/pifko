import assert from "node:assert/strict"
import test from "node:test"

import { chunk, ensureCollection } from "../src/collection.js"

test("chunks a list without dropping or duplicating items", () => {
  assert.deepEqual(chunk([1, 2, 3, 4, 5], 2), [[1, 2], [3, 4], [5]])
})

test("an empty list produces no batches", () => {
  assert.deepEqual(chunk([], 64), [])
})

function fakeQdrant({ exists, size = 384 }) {
  const calls = []
  return {
    calls,
    async collectionExists() {
      return { exists }
    },
    async createCollection(name, config) {
      calls.push(["createCollection", name, config])
    },
    async getCollection() {
      return { config: { params: { vectors: { size } } } }
    },
    async createPayloadIndex(name, config) {
      calls.push(["createPayloadIndex", name, config])
    },
  }
}

test("creates a 384-dimension cosine collection when it is missing", async () => {
  const qdrant = fakeQdrant({ exists: false })

  await ensureCollection(qdrant, "listings", [])

  assert.deepEqual(qdrant.calls[0], [
    "createCollection",
    "listings",
    { vectors: { size: 384, distance: "Cosine" } },
  ])
})

test("does not recreate an existing collection", async () => {
  const qdrant = fakeQdrant({ exists: true })

  await ensureCollection(qdrant, "listings", [])

  assert.equal(qdrant.calls.some(([name]) => name === "createCollection"), false)
})

test("creates every payload index it is given", async () => {
  const qdrant = fakeQdrant({ exists: true })
  const indexes = [
    { field_name: "city", field_schema: "keyword" },
    { field_name: "price", field_schema: "float" },
  ]

  await ensureCollection(qdrant, "listings", indexes)

  assert.deepEqual(qdrant.calls, [
    ["createPayloadIndex", "listings", indexes[0]],
    ["createPayloadIndex", "listings", indexes[1]],
  ])
})

test("refuses a collection whose dimensions do not match the model", async () => {
  const qdrant = fakeQdrant({ exists: true, size: 1536 })

  await assert.rejects(
    () => ensureCollection(qdrant, "listings", []),
    /has 1536 dimensions, the model produces 384/,
  )
})
