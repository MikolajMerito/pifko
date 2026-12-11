import assert from "node:assert/strict"
import test from "node:test"

import { rankPopular } from "../src/popular.js"

test("ranks by like count, most liked first", () => {
  const likes = [{ item_id: 1 }, { item_id: 2 }, { item_id: 2 }, { item_id: 3 }, { item_id: 3 }, { item_id: 3 }]

  assert.deepEqual(rankPopular(likes), [3, 2, 1])
})

test("skips items the user already rated", () => {
  const likes = [{ item_id: 3 }, { item_id: 3 }, { item_id: 1 }]

  assert.deepEqual(rankPopular(likes, new Set([3])), [1])
})

test("respects the limit", () => {
  const likes = [{ item_id: 1 }, { item_id: 2 }, { item_id: 3 }]

  assert.deepEqual(rankPopular(likes, new Set(), 2), [1, 2])
})

test("breaks ties by id so the order is stable", () => {
  const likes = [{ item_id: 9 }, { item_id: 4 }]

  assert.deepEqual(rankPopular(likes), [4, 9])
})

test("returns nothing when nobody liked anything", () => {
  assert.deepEqual(rankPopular([]), [])
})
