import assert from "node:assert/strict"
import test from "node:test"

import { chunk, ensureCollection } from "../src/sync.js"

test("chunks a list without dropping or duplicating items", () => {
  assert.deepEqual(chunk([1, 2, 3, 4, 5], 2), [[1, 2], [3, 4], [5]])
})

test("an empty list produces no batches", () => {
  assert.deepEqual(chunk([], 64), [])
})

function fakeQdrant({ exists, size }) {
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
  const qdrant = fakeQdrant({ exists: false, size: 384 })

  await ensureCollection(qdrant)

  const [call] = qdrant.calls
  assert.equal(call[0], "createCollection")
  assert.deepEqual(call[2], { vectors: { size: 384, distance: "Cosine" } })
})

test("does not recreate an existing collection", async () => {
  const qdrant = fakeQdrant({ exists: true, size: 384 })

  await ensureCollection(qdrant)

  assert.equal(qdrant.calls.some(([name]) => name === "createCollection"), false)
})

test("indexes the category payload field", async () => {
  const qdrant = fakeQdrant({ exists: true, size: 384 })

  await ensureCollection(qdrant)

  assert.deepEqual(qdrant.calls.at(-1), [
    "createPayloadIndex",
    "items",
    { field_name: "category", field_schema: "keyword" },
  ])
})

test("refuses a collection whose dimensions do not match the model", async () => {
  const qdrant = fakeQdrant({ exists: true, size: 768 })

  await assert.rejects(() => ensureCollection(qdrant), /768 dimensions/)
})
