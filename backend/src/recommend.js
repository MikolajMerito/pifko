// Pure helpers that turn a user's ratings into a Qdrant query.
// No network and no database here, so every rule is testable in isolation.

export const LIKE = 1
export const DISLIKE = -1

// Qdrant takes the liked and disliked item ids as separate lists.
export function splitInteractions(interactions = []) {
  const positive = []
  const negative = []

  for (const { item_id: itemId, value } of interactions) {
    if (value === LIKE) positive.push(itemId)
    else if (value === DISLIKE) negative.push(itemId)
  }

  return { positive, negative }
}

// Anything the user already rated must never come back as a recommendation.
export function ratedItemIds(interactions = []) {
  return new Set(interactions.map(({ item_id: itemId }) => itemId))
}

// Keeps the incoming order, so Qdrant's score order survives the filter.
export function dropRated(points = [], ratedIds = new Set()) {
  return points.filter((point) => !ratedIds.has(point.id))
}
