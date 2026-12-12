import cors from "cors"
import express from "express"

import { createRequireUser } from "./auth.js"
import { availabilityRangeProblems, validateListing } from "./listing-input.js"
import { createListing, getListing, updateListing } from "./listings.js"
import { searchListings } from "./listing-search.js"
import { recommendListings } from "./listing-recommendations.js"
import {
  availabilityProblems,
  cancelReservation,
  createReservation,
  hasReservationConflict,
  validateReservationInput,
} from "./reservations.js"

const MAX_LIMIT = 50

// limit is optional but must be a small positive integer; anything else is a 400
// instead of a surprise inside Qdrant.
function readLimit(raw, fallback = 10) {
  if (raw === undefined) return fallback
  const value = Number(raw)
  return Number.isInteger(value) && value >= 1 && value <= MAX_LIMIT ? value : null
}

// An id that is not a positive integer must not travel to Supabase or Qdrant.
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
      const rangeProblems = availabilityRangeProblems(existing, value)
      if (problems.length > 0 || rangeProblems.length > 0) {
        res.status(400).json({ error: "invalid_listing", problems: [...problems, ...rangeProblems] })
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

      const startDate = req.body.start_date
      const endDate = req.body.end_date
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

      const unavailable = availabilityProblems(listing, startDate, endDate)
      if (unavailable.length > 0) {
        res.status(409).json({ error: "unavailable_dates", problems: unavailable })
        return
      }
      if (await hasReservationConflict(supabase, listing.id, startDate, endDate)) {
        res.status(409).json({ error: "date_conflict" })
        return
      }

      const reservation = await createReservation(supabase, {
        listing,
        requesterId: req.user.id,
        startDate,
        endDate,
      })
      res.status(201).json({ reservation })
    } catch (error) {
      // Two requests can pass the precheck together; the exclusion constraint
      // in the database is the final guard and surfaces as 23P01.
      if (error?.code === "23P01") {
        res.status(409).json({ error: "date_conflict" })
        return
      }
      next(error)
    }
  })

  // Cancelling is only a status change. The requester or the listing owner may
  // do it; pricing and ownership never come from the client.
  app.patch("/reservations/:id/cancel", createRequireUser(supabase), async (req, res, next) => {
    try {
      const id = readItemId(req.params.id)
      if (id === null) {
        res.status(400).json({ error: "invalid_item_id" })
        return
      }

      const result = await cancelReservation(supabase, { id, userId: req.user.id })
      if (result.status === "not_found") {
        res.status(404).json({ error: "not_found" })
        return
      }
      if (result.status === "forbidden") {
        res.status(403).json({ error: "forbidden" })
        return
      }
      if (result.status === "invalid_status") {
        res.status(409).json({ error: "invalid_reservation_status" })
        return
      }
      res.json({ reservation: result.reservation })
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
