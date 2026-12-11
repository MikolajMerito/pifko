import assert from "node:assert/strict"
import test from "node:test"

import { rankPopularItems } from "../src/popular.js"

const ITEMS = [
  { id: 1, title: "Miś" },
  { id: 2, title: "Matrix" },
  { id: 3, title: "Incepcja" },
]

test("ranks by like count, most liked first", () => {
  const likes = [{ item_id: 1 }, { item_id: 3 }, { item_id: 3 }]

  assert.deepEqual(rankPopularItems(ITEMS, likes).map((item) => item.id), [3, 1, 2])
})

test("never returns an item the user already rated, including dislikes", () => {
  const likes = [{ item_id: 1 }, { item_id: 3 }, { item_id: 3 }]

  const result = rankPopularItems(ITEMS, likes, new Set([1, 3]))

  assert.deepEqual(result.map((item) => item.id), [2])
})

test("falls back to catalog order when nobody liked anything", () => {
  assert.deepEqual(rankPopularItems(ITEMS, []).map((item) => item.id), [1, 2, 3])
})

test("respects the limit", () => {
  assert.equal(rankPopularItems(ITEMS, [], new Set(), 2).length, 2)
})

test("breaks ties by id so the order is stable", () => {
  const likes = [{ item_id: 3 }, { item_id: 1 }]

  assert.deepEqual(rankPopularItems(ITEMS, likes).map((item) => item.id), [1, 3, 2])
})

test("returns nothing when the catalog is empty", () => {
  assert.deepEqual(rankPopularItems([], [{ item_id: 1 }]), [])
})

test("returns the item objects, not just their ids", () => {
  const result = rankPopularItems(ITEMS, [{ item_id: 2 }])

  assert.equal(result[0].title, "Matrix")
  assert.equal(Object.hasOwn(result[0], "popularity"), false)
})
