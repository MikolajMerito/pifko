import { LISTINGS_COLLECTION, listingToPoint } from "./listing-points.js"

const COLUMNS =
  "id, owner_id, category_id, type, title, description, price, price_unit, city, status, available_from, available_to"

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

export async function updateListing(supabase, qdrant, existing, patch) {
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

  // Price or status edits do not change the meaning, so no re-embedding.
  if (textChanged) await embedListing(qdrant, updated)

  return updated
}
