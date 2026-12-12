import { pathToFileURL } from "node:url"

import { createQdrantClient, createSupabaseClient } from "./clients.js"
import { LISTINGS_COLLECTION, listingToPoint } from "./listing-points.js"
import { chunk, ensureCollection } from "./sync.js"

const COLUMNS = "id, owner_id, category_id, type, title, description, price, price_unit, city, status"

export async function syncListings(supabase, qdrant) {
  // Structured filters use category_id and city, not the film "category" field.
  await ensureCollection(qdrant, LISTINGS_COLLECTION, [
    { field_name: "category_id", field_schema: "integer" },
    { field_name: "city", field_schema: "keyword" },
  ])

  const { data: listings, error } = await supabase.from("listings").select(COLUMNS).order("id")
  if (error) throw error

  const list = listings ?? []
  for (const batch of chunk(list, 64)) {
    await qdrant.upsert(LISTINGS_COLLECTION, {
      wait: true,
      points: batch.map(listingToPoint),
    })
    console.log(`upserted ${batch.length} points`)
  }

  console.log(`Synced ${list.length} listings into collection ${LISTINGS_COLLECTION}`)
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  syncListings(createSupabaseClient(), createQdrantClient()).catch((error) => {
    console.error(`Sync failed: ${error.message}`)
    process.exitCode = 1
  })
}
