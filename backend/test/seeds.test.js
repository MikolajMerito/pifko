import assert from "node:assert/strict"
import { readFileSync, readdirSync } from "node:fs"
import test from "node:test"

// Seeds are applied by a person, so the cheapest useful check is structural:
// every row parses, titles never collide between files, and every new row has
// the category the API filters and Qdrant Visualize colours by.

const MIGRATIONS = new URL("../../supabase/migrations/", import.meta.url)

const ROW = /^\s*\('([^']*)',\s*(\d{4}),\s*'([^']*)'(?:,\s*'([^']*)')?\),?\s*$/

const CATEGORIES = new Set([
  "Sci-Fi",
  "Kryminał",
  "Thriller",
  "Dramat",
  "Wojenny",
  "Historyczny",
  "Fantasy",
  "Animacja",
  "Komedia",
  "Horror",
  "Musical",
  "Romans",
])

function seedRows() {
  const rows = []
  for (const file of readdirSync(MIGRATIONS).filter((name) => name.includes("seed_items"))) {
    const body = readFileSync(new URL(file, MIGRATIONS), "utf8")
    for (const line of body.split("\n").map((text) => text.trim())) {
      if (!line.startsWith("('")) continue
      const match = ROW.exec(line)
      assert.ok(match, `unparsable row in ${file}: ${line}`)
      rows.push({ file, title: match[1], year: Number(match[2]), description: match[3], category: match[4] })
    }
  }
  return rows
}

test("the catalog has 100 films", () => {
  assert.equal(seedRows().length, 100)
})

test("no title and year pair appears twice, across all seed files", () => {
  const keys = seedRows().map((row) => `${row.title}|${row.year}`)
  assert.equal(new Set(keys).size, keys.length)
})

test("every expanded row has a known category", () => {
  const categorized = seedRows().filter((row) => row.category !== undefined)
  assert.equal(categorized.length, 60)
  for (const row of categorized) {
    assert.ok(CATEGORIES.has(row.category), `${row.file}: unknown category ${row.category}`)
  }
})

test("descriptions are long enough to embed meaningfully", () => {
  for (const row of seedRows()) {
    assert.ok(row.description.length >= 40, `${row.file}: description too short for ${row.title}`)
  }
})
