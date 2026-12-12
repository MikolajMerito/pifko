import { LISTINGS_COLLECTION } from "./listing-points.js"
import { loadInScoreOrder } from "./listing-search.js"

export function historyIds(history = []) {
  return [...new Set(history.map((entry) => entry.listing_id))]
}

// Cold start: most viewed listings across all users, but never the user's own
// listings and never unavailable ones. Items with no views fill the remainder.
export function rankPopularListings(listings = [], history = [], userId, limit = 10) {
  const views = new Map()
  for (const { listing_id: listingId } of history) {
    views.set(listingId, (views.get(listingId) ?? 0) + 1)
  }

  return listings
    .filter((listing) => listing.status === "available" && listing.owner_id !== userId)
    .map((listing) => ({ listing, views: views.get(listing.id) ?? 0 }))
    .sort((a, b) => b.views - a.views || a.listing.id - b.listing.id)
    .slice(0, limit)
    .map(({ listing }) => listing)
}

async function popularListings(supabase, userId, limit) {
  const [{ data: listings, error: listingsError }, { data: history, error: historyError }] =
    await Promise.all([
      supabase.from("listings").select("*").order("id"),
      supabase.from("user_history").select("listing_id").limit(1000),
    ])
  if (listingsError) throw listingsError
  if (historyError) throw historyError

  return rankPopularListings(listings ?? [], history ?? [], userId, limit)
}

export async function recommendListings(supabase, qdrant, { userId, limit }) {
  const { data: history, error } = await supabase
    .from("user_history")
    .select("listing_id, action")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(50)
  if (error) throw error

  const viewed = historyIds(history ?? [])

  if (viewed.length === 0) {
    return { source: "popular", items: await popularListings(supabase, userId, limit) }
  }

  const result = await qdrant.query(LISTINGS_COLLECTION, {
    query: { recommend: { positive: viewed, negative: [], strategy: "average_vector" } },
    filter: {
      must: [{ key: "status", match: { value: "available" } }],
      // Your own listings and the ones you already opened are not suggestions.
      must_not: [{ key: "owner_id", match: { value: userId } }, { has_id: viewed }],
    },
    limit,
    with_payload: true,
  })

  return { source: "qdrant", items: await loadInScoreOrder(supabase, result.points) }
}
