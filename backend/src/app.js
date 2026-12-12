import cors from "cors"
import express from "express"

import { createRequireUser } from "./auth.js"
import { COLLECTION, MODEL } from "./clients.js"
import { validateListing } from "./listing-input.js"
import { createListing, getListing, updateListing } from "./listings.js"
import { searchListings } from "./listing-search.js"
import { recommendListings } from "./listing-recommendations.js"
import { createReservation, validateReservationInput } from "./reservations.js"
import { QUERY_PREFIX, toItem } from "./points.js"
import { fetchPopular } from "./popular.js"
import { dropRated, ratedItemIds, splitInteractions } from "./recommend.js"

const MAX_LIMIT = 50

// limit is optional but must be a small positive integer; anything else is a 400
// instead of a surprise inside Qdrant.
function readLimit(raw, fallback = 10) {
  if (raw === undefined) return fallback
  const value = Number(raw)
  return Number.isInteger(value) && value >= 1 && value <= MAX_LIMIT ? value : null
}

// /items/abc must not turn into NaN and travel to Qdrant.
function readItemId(raw) {
  const value = Number(raw)
  return Number.isInteger(value) && value > 0 ? value : null
}

export function createApp({ supabase, qdrant }) {
  const app = express()

  // Native fetch has no CORS concept; this only matters for Expo web and for
  // testing the API from a browser during the demo.
  app.use(cors())
  app.use(express.json())

  app.get("/health", (req, res) => {
    res.json({ ok: true })
  })

  app.get("/recommendations", createRequireUser(supabase), async (req, res, next) => {
    try {
      const limit = readLimit(req.query.limit)
      if (limit === null) {
        res.status(400).json({ error: "invalid_limit" })
        return
      }

      const { data: rated, error } = await supabase
        .from("interactions")
        .select("item_id, value")
        .eq("user_id", req.user.id)
      if (error) {
        res.status(500).json({ error: "ratings_unavailable" })
        return
      }

      const { positive, negative } = splitInteractions(rated ?? [])
      const ratedIds = ratedItemIds(rated ?? [])
      const category = req.query.category === undefined ? null : String(req.query.category)

      if (positive.length === 0) {
        // Cold start: nothing to recommend from, so show the most liked items,
        // still honouring the category filter and the user's own ratings.
        res.json({
          source: "popular",
          items: await fetchPopular(supabase, ratedIds, limit, category),
        })
        return
      }

      const result = await qdrant.query(COLLECTION, {
        query: { recommend: { positive, negative, strategy: "average_vector" } },
        filter: {
          // Defence in depth: already rated items never come back.
          must_not: [{ has_id: [...ratedIds] }],
          ...(category ? { must: [{ key: "category", match: { value: category } }] } : {}),
        },
        limit,
        with_payload: true,
      })

      res.json({ source: "qdrant", items: dropRated(result.points, ratedIds).map(toItem) })
    } catch (error) {
      next(error)
    }
  })

  // "Podobne": nearest neighbours of an existing point. The point itself is
  // excluded, so the screen never repeats the item you opened.
  app.get("/items/:id/similar", async (req, res, next) => {
    try {
      const id = readItemId(req.params.id)
      if (id === null) {
        res.status(400).json({ error: "invalid_item_id" })
        return
      }
      const limit = readLimit(req.query.limit, 5)
      if (limit === null) {
        res.status(400).json({ error: "invalid_limit" })
        return
      }

      const result = await qdrant.query(COLLECTION, {
        query: id,
        filter: { must_not: [{ has_id: [id] }] },
        limit,
        with_payload: true,
      })

      res.json({ items: result.points.map(toItem) })
    } catch (error) {
      next(error)
    }
  })

  // Semantic search: Qdrant embeds the text through Cloud Inference. E5 models
  // want "query: " on searches, just as documents get "passage: " during sync.
  app.get("/search", async (req, res, next) => {
    try {
      const text = String(req.query.q ?? "").trim()
      if (!text) {
        res.json({ items: [] })
        return
      }
      const limit = readLimit(req.query.limit)
      if (limit === null) {
        res.status(400).json({ error: "invalid_limit" })
        return
      }

      const result = await qdrant.query(COLLECTION, {
        query: { text: `${QUERY_PREFIX}${text}`, model: MODEL },
        limit,
        with_payload: true,
      })

      res.json({ items: result.points.map(toItem) })
    } catch (error) {
      next(error)
    }
  })

  // Creating a listing also creates its embedding, so it is searchable at once.
  app.post("/listings", createRequireUser(supabase), async (req, res, next) => {
    try {
      const { problems, value } = validateListing(req.body)
      if (problems.length > 0) {
        res.status(400).json({ error: "invalid_listing", problems })
        return
      }

      const listing = await createListing(supabase, qdrant, req.user.id, value)
      res.status(201).json({ listing })
    } catch (error) {
      next(error)
    }
  })

  // Only the owner may edit. The backend uses the secret key, which bypasses
  // RLS, so ownership is checked here explicitly.
  app.patch("/listings/:id", createRequireUser(supabase), async (req, res, next) => {
    try {
      const id = readItemId(req.params.id)
      if (id === null) {
        res.status(400).json({ error: "invalid_item_id" })
        return
      }

      const existing = await getListing(supabase, id)
      if (!existing) {
        res.status(404).json({ error: "not_found" })
        return
      }
      if (existing.owner_id !== req.user.id) {
        res.status(403).json({ error: "forbidden" })
        return
      }

      const { problems, value } = validateListing(req.body, { partial: true })
      if (problems.length > 0) {
        res.status(400).json({ error: "invalid_listing", problems })
        return
      }

      const listing = await updateListing(supabase, qdrant, existing, value)
      res.json({ listing })
    } catch (error) {
      next(error)
    }
  })

  // Semantic search plus structured filters. Without q it is a filtered read.
  app.get("/listings/search", async (req, res, next) => {
    try {
      const q = String(req.query.q ?? "").trim()
      const city = String(req.query.city ?? "").trim() || null
      const categoryId = req.query.category_id === undefined ? null : Number(req.query.category_id)
      const maxPrice = req.query.max_price === undefined ? null : Number(req.query.max_price)

      if (categoryId !== null && (!Number.isInteger(categoryId) || categoryId < 1)) {
        res.status(400).json({ error: "invalid_filter" })
        return
      }
      if (maxPrice !== null && (!Number.isFinite(maxPrice) || maxPrice < 0)) {
        res.status(400).json({ error: "invalid_filter" })
        return
      }

      const limit = readLimit(req.query.limit)
      if (limit === null) {
        res.status(400).json({ error: "invalid_limit" })
        return
      }

      const items = await searchListings(supabase, qdrant, { q, city, categoryId, maxPrice, limit })
      res.json({ items })
    } catch (error) {
      next(error)
    }
  })

  // Personalized suggestions built from the user's view history.
  app.get("/listings/recommendations", createRequireUser(supabase), async (req, res, next) => {
    try {
      const limit = readLimit(req.query.limit)
      if (limit === null) {
        res.status(400).json({ error: "invalid_limit" })
        return
      }

      const result = await recommendListings(supabase, qdrant, { userId: req.user.id, limit })
      res.json(result)
    } catch (error) {
      next(error)
    }
  })

  // Booking: dates are validated, price is computed on the server, and the
  // listing must be available and belong to someone else.
  app.post("/reservations", createRequireUser(supabase), async (req, res, next) => {
    try {
      const problems = validateReservationInput(req.body ?? {})
      if (problems.length > 0) {
        res.status(400).json({ error: "invalid_reservation", problems })
        return
      }

      const listing = await getListing(supabase, Number(req.body.listing_id))
      if (!listing) {
        res.status(404).json({ error: "not_found" })
        return
      }
      if (listing.owner_id === req.user.id) {
        res.status(403).json({ error: "own_listing" })
        return
      }
      if (listing.status !== "available") {
        res.status(409).json({ error: "unavailable" })
        return
      }

      const reservation = await createReservation(supabase, {
        listing,
        requesterId: req.user.id,
        startDate: req.body.start_date,
        endDate: req.body.end_date,
      })
      res.status(201).json({ reservation })
    } catch (error) {
      next(error)
    }
  })

  app.use((req, res) => {
    res.status(404).json({ error: "not_found" })
  })

  app.use((error, req, res, next) => {
    console.error(error)
    res.status(500).json({ error: "internal" })
  })

  return app
}
