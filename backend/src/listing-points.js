import { EMBEDDING_MODEL, PASSAGE_PREFIX } from "./points.js"

export const LISTINGS_COLLECTION = "listings"

// Structured fields live in the payload so Qdrant can filter on them. They are
// never embedded: a price or status change must not alter the vector.
export function listingPayload(listing) {
  return {
    title: listing.title,
    description: listing.description,
    type: listing.type,
    price: listing.price,
    price_unit: listing.price_unit,
    city: listing.city,
    status: listing.status,
    category_id: listing.category_id,
    owner_id: listing.owner_id,
  }
}

// A listing is embedded from its title and description; city, price and
// category stay structured and are filtered on, never embedded.
export function listingToPoint(listing) {
  if (listing?.id === undefined || listing?.id === null) {
    throw new TypeError("listing.id is required: it is the Qdrant point id")
  }

  return {
    id: listing.id,
    vector: {
      text: `${PASSAGE_PREFIX}${listing.title}. ${listing.description}`,
      model: EMBEDDING_MODEL,
    },
    payload: listingPayload(listing),
  }
}
