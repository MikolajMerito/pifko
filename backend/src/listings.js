import { LISTINGS_COLLECTION, listingPayload, listingToPoint } from "./listing-points.js"

const COLUMNS =
  "id, owner_id, category_id, type, title, description, price, price_unit, city, status, available_from, available_to"

const ROLLBACK_COLUMNS = [
  "category_id",
  "type",
  "title",
  "description",
  "price",
  "price_unit",
  "city",
  "status",
  "available_from",
  "available_to",
]

export async function getListing(supabase, id) {
  const { data, error } = await supabase.from("listings").select(COLUMNS).eq("id", id).maybeSingle()
  if (error) throw error
  return data
}

// Every write to searchable text also writes its vector, so a new or edited
// listing is searchable immediately without running sync.
export async function embedListing(qdrant, listing) {
  await qdrant.upsert(LISTINGS_COLLECTION, {
    wait: true,
    points: [listingToPoint(listing)],
  })
}

// Status, price, city and category do not change the meaning of the listing, so
// the vector stays and only the filterable payload is refreshed.
export async function syncListingPayload(qdrant, listing) {
  await qdrant.setPayload(LISTINGS_COLLECTION, {
    wait: true,
    points: [listing.id],
    payload: listingPayload(listing),
  })
}

export async function createListing(supabase, qdrant, ownerId, input) {
  const { data: listing, error } = await supabase
    .from("listings")
    .insert({ ...input, owner_id: ownerId })
    .select(COLUMNS)
    .single()
  if (error) throw error

  try {
    await embedListing(qdrant, listing)
  } catch (cause) {
    // Do not leave a listing that can never be found by semantic search.
    await supabase.from("listings").delete().eq("id", listing.id)
    throw cause
  }

  return listing
}

function rollbackRow(existing) {
  return Object.fromEntries(ROLLBACK_COLUMNS.map((column) => [column, existing[column]]))
}

export async function updateListing(supabase, qdrant, existing, patch) {
  if (Object.keys(patch).length === 0) return existing

  const { data: updated, error } = await supabase
    .from("listings")
    .update(patch)
    .eq("id", existing.id)
    .select(COLUMNS)
    .single()
  if (error) throw error

  const textChanged =
    (patch.title !== undefined && patch.title !== existing.title) ||
    (patch.description !== undefined && patch.description !== existing.description)

  try {
    // Price or status edits do not change the meaning, so no re-embedding. The
    // payload must still change, or search filters keep seeing the old status.
    if (textChanged) await embedListing(qdrant, updated)
    else await syncListingPayload(qdrant, updated)
  } catch (cause) {
    // Keep Supabase and Qdrant consistent: if the payload cannot be written,
    // put the row back instead of leaving search with stale data.
    try {
      await supabase.from("listings").update(rollbackRow(existing)).eq("id", existing.id)
    } catch {
      // Nothing more we can do; the next sync repairs Qdrant.
    }
    throw cause
  }

  return updated
}
