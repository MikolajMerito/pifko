import assert from "node:assert/strict"
import test from "node:test"

import { listingToPoint } from "../src/listing-points.js"
import { EMBEDDING_DIMENSIONS } from "../src/points.js"

const LISTING = {
  id: 12,
  owner_id: "11111111-1111-1111-1111-111111111111",
  category_id: 1,
  type: "item",
  title: "Myjka ciśnieniowa",
  description: "Myjka do czyszczenia tarasu i kostki brukowej.",
  price: 40,
  price_unit: "day",
  city: "Gdańsk",
  status: "available",
}

test("uses listings.id as the Qdrant point id", () => {
  assert.equal(listingToPoint(LISTING).id, 12)
})

test("the model has the dimension the collection expects", () => {
  assert.equal(EMBEDDING_DIMENSIONS, 384)
})

test("embeds the title and description with the passage prefix", () => {
  assert.equal(
    listingToPoint(LISTING).vector.text,
    "passage: Myjka ciśnieniowa. Myjka do czyszczenia tarasu i kostki brukowej.",
  )
  assert.equal(listingToPoint(LISTING).vector.model, "intfloat/multilingual-e5-small")
})

test("keeps structured fields in the payload for filtering", () => {
  const { payload } = listingToPoint(LISTING)

  assert.equal(payload.city, "Gdańsk")
  assert.equal(payload.price, 40)
  assert.equal(payload.price_unit, "day")
  assert.equal(payload.type, "item")
  assert.equal(payload.status, "available")
  assert.equal(payload.category_id, 1)
})

test("refuses a listing without an id", () => {
  assert.throws(() => listingToPoint({ title: "Wiertarka" }), /listing.id is required/)
})
