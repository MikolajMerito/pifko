// Cold start: a user with no likes cannot be used in a Qdrant recommend query,
// so we fall back to what other users liked most.

export function rankPopular(likes = [], excluded = new Set(), limit = 10) {
  const counts = new Map()
  for (const { item_id: itemId } of likes) {
    counts.set(itemId, (counts.get(itemId) ?? 0) + 1)
  }

  return [...counts.entries()]
    .filter(([id]) => !excluded.has(id))
    .sort((a, b) => b[1] - a[1] || a[0] - b[0]) // ties keep a stable order
    .slice(0, limit)
    .map(([id]) => id)
}

// Two queries: count likes, then read the items in that order. When nobody has
// liked anything yet, the first items of the catalog are the last resort.
export async function fetchPopular(supabase, excluded, limit) {
  const { data: likes, error } = await supabase.from("interactions").select("item_id").eq("value", 1)
  if (error) throw error

  const ranked = rankPopular(likes ?? [], excluded, limit)

  if (ranked.length === 0) {
    const { data, error: fallbackError } = await supabase
      .from("items")
      .select("*")
      .order("id")
      .limit(limit)
    if (fallbackError) throw fallbackError
    return data ?? []
  }

  const { data, error: itemsError } = await supabase.from("items").select("*").in("id", ranked)
  if (itemsError) throw itemsError

  const byId = new Map((data ?? []).map((item) => [item.id, item]))
  return ranked.map((id) => byId.get(id)).filter(Boolean)
}
