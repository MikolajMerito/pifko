import assert from "node:assert/strict"
import test from "node:test"

import { embeddingText, EMBEDDING_DIMENSIONS, EMBEDDING_MODEL, toPoint } from "../src/points.js"

const ITEM = {
  id: 42,
  title: "Incepcja",
  year: 2010,
  overview: "Złodziej myśli wkracza do snów.",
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

test("prefixes the document with the E5 passage prompt", () => {
  assert.equal(toPoint(ITEM).vector.text, "passage: Incepcja. Złodziej myśli wkracza do snów.")
})

test("keeps display fields in the payload, because inference text is not stored", () => {
  assert.deepEqual(toPoint(ITEM).payload, {
    title: "Incepcja",
    year: 2010,
    overview: "Złodziej myśli wkracza do snów.",
  })
})

test("does not duplicate the id inside the payload", () => {
  assert.equal(Object.hasOwn(toPoint(ITEM).payload, "id"), false)
})

test("copes with an item that has no description yet", () => {
  assert.equal(embeddingText({ title: "Miś", overview: "" }), "Miś.")
  assert.equal(embeddingText({ title: "Miś", overview: null }), "Miś.")
})

test("refuses an item without an id instead of inventing one", () => {
  assert.throws(() => toPoint({ title: "Miś", year: 1980 }), /item.id is required/)
})
