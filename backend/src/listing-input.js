// Validates listing input before it reaches Supabase. The database has its own
// CHECK constraints; these messages exist so the app gets a useful 400 instead
// of a Postgres error.

import { isIsoDate } from "./reservations.js"

const TYPES = new Set(["item", "service"])
const UNITS = new Set(["day", "hour", "fixed"])
const STATUSES = new Set(["available", "unavailable", "archived"])

export function validateListing(body, { partial = false } = {}) {
  const source = body ?? {}
  const problems = []
  const value = {}

  function text(field) {
    if (partial && source[field] === undefined) return
    const text = String(source[field] ?? "").trim()
    if (!text) problems.push(`${field} is required`)
    else value[field] = text
  }

  text("title")
  text("description")
  text("city")

  if (!partial || source.type !== undefined) {
    const type = String(source.type ?? "")
    if (!TYPES.has(type)) problems.push("type must be item or service")
    else value.type = type
  }

  if (!partial || source.category_id !== undefined) {
    const categoryId = Number(source.category_id)
    if (!Number.isInteger(categoryId) || categoryId < 1) {
      problems.push("category_id must be a positive integer")
    } else value.category_id = categoryId
  }

  if (!partial || source.price !== undefined) {
    const price = Number(source.price)
    if (!Number.isFinite(price) || price < 0) problems.push("price must be a non-negative number")
    else value.price = price
  }

  if (source.price_unit !== undefined || !partial) {
    const unit = String(source.price_unit ?? "day")
    if (!UNITS.has(unit)) problems.push("price_unit must be day, hour or fixed")
    else value.price_unit = unit
  }

  if (source.status !== undefined) {
    const status = String(source.status)
    if (!STATUSES.has(status)) problems.push("status must be available, unavailable or archived")
    else value.status = status
  }

  // Availability is optional; an empty string clears the bound.
  for (const field of ["available_from", "available_to"]) {
    if (partial && source[field] === undefined) continue
    if (source[field] === undefined || source[field] === null || source[field] === "") {
      value[field] = null
      continue
    }
    const text = String(source[field])
    if (!isIsoDate(text)) problems.push(`${field} must be a valid date (YYYY-MM-DD)`)
    else value[field] = text
  }

  if (value.available_from && value.available_to && value.available_to < value.available_from) {
    problems.push("available_to must not be before available_from")
  }

  return { problems, value }
}

// A partial patch may supply only one bound, so compare it with the stored row.
export function availabilityRangeProblems(existing, patch) {
  const from = Object.hasOwn(patch, "available_from") ? patch.available_from : existing.available_from
  const to = Object.hasOwn(patch, "available_to") ? patch.available_to : existing.available_to
  if (from && to && to < from) return ["available_to must not be before available_from"]
  return []
}
