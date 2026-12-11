import assert from "node:assert/strict"
import test from "node:test"

import {
  embeddingText,
  EMBEDDING_DIMENSIONS,
  EMBEDDING_MODEL,
  PASSAGE_PREFIX,
  QUERY_PREFIX,
  toItem,
  toPoint,
} from "../src/points.js"

const ITEM = {
  id: 42,
  title: "Incepcja",
  year: 2010,
  description: "Złodziej myśli wkracza do snów.",
  category: "Sci-Fi",
  image_url: null,
}

test("uses items.id as the point id", () => {
  assert.equal(toPoint(ITEM).id, 42)
})

test("asks Qdrant Cloud Inference for the fixed model", () => {
  const point = toPoint(ITEM)

  assert.equal(point.vector.model, EMBEDDING_MODEL)
  assert.equal(point.vector.model, "intfloat/multilingual-e5-small")
})

test("the model has the dimension the collection expects", () => {
  assert.equal(EMBEDDING_DIMENSIONS, 384)
})

test("prefixes documents as passages and queries as queries", () => {
  assert.equal(PASSAGE_PREFIX, "passage: ")
  assert.equal(QUERY_PREFIX, "query: ")
  assert.equal(toPoint(ITEM).vector.text, "passage: Incepcja. Złodziej myśli wkracza do snów.")
})

test("keeps display fields in the payload, because inference text is not stored", () => {
  assert.deepEqual(toPoint(ITEM).payload, {
    title: "Incepcja",
    year: 2010,
    description: "Złodziej myśli wkracza do snów.",
    category: "Sci-Fi",
    image_url: null,
  })
})

test("carries the category, which the app filters and groups by", () => {
  assert.equal(toPoint(ITEM).payload.category, "Sci-Fi")
})

test("does not duplicate the id inside the payload", () => {
  assert.equal(Object.hasOwn(toPoint(ITEM).payload, "id"), false)
})

test("copes with an item that has no description yet", () => {
  assert.equal(embeddingText({ title: "Miś", description: "" }), "Miś.")
  assert.equal(embeddingText({ title: "Miś", description: null }), "Miś.")
})

test("flattens a Qdrant point for the app", () => {
  assert.deepEqual(toItem({ id: 7, score: 0.5, payload: { title: "Matrix", category: "Sci-Fi" } }), {
    id: 7,
    score: 0.5,
    title: "Matrix",
    category: "Sci-Fi",
  })
})
