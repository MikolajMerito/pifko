import assert from "node:assert/strict"
import test from "node:test"

import { dropRated, ratedItemIds, splitInteractions } from "../src/recommend.js"

test("splits likes and dislikes into two lists", () => {
  const result = splitInteractions([
    { item_id: 4, value: 1 },
    { item_id: 9, value: -1 },
    { item_id: 12, value: 1 },
  ])

  assert.deepEqual(result, { positive: [4, 12], negative: [9] })
})

test("keeps the order in which the ratings were read", () => {
  const result = splitInteractions([
    { item_id: 3, value: 1 },
    { item_id: 1, value: 1 },
    { item_id: 2, value: 1 },
  ])

  assert.deepEqual(result.positive, [3, 1, 2])
})

test("ignores values that are neither a like nor a dislike", () => {
  const result = splitInteractions([
    { item_id: 1, value: 0 },
    { item_id: 2, value: 5 },
    { item_id: 3, value: 1 },
  ])

  assert.deepEqual(result, { positive: [3], negative: [] })
})

test("returns empty lists for a user with no ratings", () => {
  assert.deepEqual(splitInteractions([]), { positive: [], negative: [] })
})

test("collects every rated id, like or dislike", () => {
  const ids = ratedItemIds([
    { item_id: 7, value: -1 },
    { item_id: 8, value: 1 },
  ])

  assert.deepEqual([...ids].sort((a, b) => a - b), [7, 8])
})

test("drops rated items and keeps Qdrant's score order", () => {
  const points = [{ id: 5 }, { id: 8 }, { id: 2 }, { id: 7 }]
  const result = dropRated(points, new Set([8, 7]))

  assert.deepEqual(result, [{ id: 5 }, { id: 2 }])
})

test("drops nothing when the user has no ratings", () => {
  const points = [{ id: 1 }, { id: 2 }]

  assert.deepEqual(dropRated(points, new Set()), points)
})

test("handles an empty result set from Qdrant", () => {
  assert.deepEqual(dropRated([], new Set([1])), [])
})
