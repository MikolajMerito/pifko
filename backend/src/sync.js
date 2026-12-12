import { pathToFileURL } from "node:url"

import { COLLECTION, createQdrantClient, createSupabaseClient } from "./clients.js"
import { EMBEDDING_DIMENSIONS, toPoint } from "./points.js"

export function chunk(list, size) {
  const batches = []
  for (let index = 0; index < list.length; index += size) {
    batches.push(list.slice(index, index + size))
  }
  return batches
}

// Creates the collection when missing, and refuses to write into one whose
// vector size does not match the embedding model. A size mismatch means the
// collection has to be deleted and synced again, not "fixed" in place.
export async function ensureCollection(
  qdrant,
  collection = COLLECTION,
  indexes = [{ field_name: "category", field_schema: "keyword" }],
) {
  const { exists } = await qdrant.collectionExists(collection)

  if (!exists) {
    await qdrant.createCollection(collection, {
      vectors: { size: EMBEDDING_DIMENSIONS, distance: "Cosine" },
    })
  }

  const info = await qdrant.getCollection(collection)
  const size = info.config?.params?.vectors?.size
  if (size !== EMBEDDING_DIMENSIONS) {
    throw new Error(
      `Collection ${collection} has ${size} dimensions, the model produces ${EMBEDDING_DIMENSIONS}. ` +
        "Delete the collection and run sync again.",
    )
  }

  for (const index of indexes) {
    await qdrant.createPayloadIndex(collection, index)
  }
}

export async function main() {
  const supabase = createSupabaseClient()
  const qdrant = createQdrantClient()

  await ensureCollection(qdrant)

  const { data: items, error } = await supabase
    .from("items")
    .select("id, title, year, description, category, image_url")
    .order("id")
  if (error) throw error

  const list = items ?? []
  for (const batch of chunk(list, 64)) {
    await qdrant.upsert(COLLECTION, {
      wait: true,
      points: batch.map(toPoint), // id is items.id; Qdrant computes the vector
    })
    console.log(`upserted ${batch.length} points`)
  }

  console.log(`Synced ${list.length} items into collection ${COLLECTION}`)
}

// Only run when invoked as a script, so tests can import the helpers.
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((error) => {
    console.error(`Sync failed: ${error.message}`)
    process.exitCode = 1
  })
}
