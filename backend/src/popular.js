// Cold start: a user with no likes cannot be used in a Qdrant recommend query,
// so we fall back to what other users liked most.

// Items and likes are both read in full (100 catalog rows), so ranking happens
// here where exclusions and the category filter cannot be forgotten:
//   - anything the user already rated is gone, including dislikes
//   - items with zero likes fill the rest of the list, in catalog order
export function rankPopularItems(items = [], likes = [], excluded = new Set(), limit = 10) {
  const counts = new Map()
  for (const { item_id: itemId } of likes) {
    counts.set(itemId, (counts.get(itemId) ?? 0) + 1)
  }

  return items
    .filter((item) => !excluded.has(item.id))
    .map((item) => ({ item, popularity: counts.get(item.id) ?? 0 }))
    .sort((a, b) => b.popularity - a.popularity || a.item.id - b.item.id)
    .slice(0, limit)
    .map(({ item }) => item)
}

// Two queries, no second round trip for the fallback. PostgREST caps a response
// at 1000 rows; that is fine for this catalog and demo traffic. If interactions
// grow beyond that, replace the like count with a GROUP BY in Postgres.
export async function fetchPopular(supabase, excluded, limit, category = null) {
  let itemsQuery = supabase.from("items").select("*")
  if (category) itemsQuery = itemsQuery.eq("category", category)

  const [{ data: items, error: itemsError }, { data: likes, error: likesError }] = await Promise.all([
    itemsQuery.order("id"),
    supabase.from("interactions").select("item_id").eq("value", 1),
  ])
  if (itemsError) throw itemsError
  if (likesError) throw likesError

  return rankPopularItems(items ?? [], likes ?? [], excluded, limit)
}
