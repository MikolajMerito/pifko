import { MODEL } from "./clients.js"
import { LISTINGS_COLLECTION } from "./listing-points.js"
import { QUERY_PREFIX } from "./points.js"

const COLUMNS =
  "id, owner_id, category_id, type, title, description, price, price_unit, city, status, available_from, available_to"

// Structured conditions never go into the embedding: they are filters in both
// the Qdrant query and the plain SQL query.
export function buildFilter({ city, categoryId, maxPrice }) {
  const must = [{ key: "status", match: { value: "available" } }]
  if (city) must.push({ key: "city", match: { value: city } })
  if (categoryId !== null) must.push({ key: "category_id", match: { value: categoryId } })
  if (maxPrice !== null) must.push({ key: "price", range: { lte: maxPrice } })
  return { must }
}

export async function searchListings(supabase, qdrant, { q, city, categoryId, maxPrice, limit }) {  // No text: this is a plain filtered catalog read, no vectors involved.
  if (!q) {
    let query = supabase.from("listings").select(COLUMNS).eq("status", "available")
    if (city) query = query.eq("city", city)
    if (categoryId !== null) query = query.eq("category_id", categoryId)
    if (maxPrice !== null) query = query.lte("price", maxPrice)

    const { data, error } = await query.order("id").limit(limit)
    if (error) throw error
    return data ?? []
  }

  const result = await qdrant.query(LISTINGS_COLLECTION, {
    query: { text: `${QUERY_PREFIX}${q}`, model: MODEL },
    filter: buildFilter({ city, categoryId, maxPrice }),
    limit,
    with_payload: true,
  })

  // Qdrant returns ids and scores; Supabase returns the full records.
  return loadInScoreOrder(supabase, result.points)
}

// Qdrant returns ids and scores; Supabase returns the full records.
export async function loadInScoreOrder(supabase, points) {
  const ids = points.map((point) => point.id)
  if (ids.length === 0) return []

  const { data, error } = await supabase.from("listings").select(COLUMNS).in("id", ids)
  if (error) throw error

  const byId = new Map((data ?? []).map((row) => [row.id, row]))
  return points
    .map((point) => ({ ...byId.get(point.id), score: point.score }))
    .filter((item) => item.id !== undefined)
}
