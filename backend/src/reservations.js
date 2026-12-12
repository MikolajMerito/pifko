// Price rules for a reservation. Dates are inclusive: 12–14 December is 3 days.

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/

export function daysBetween(startDate, endDate) {
  const days = Math.floor((Date.parse(endDate) - Date.parse(startDate)) / 86400000) + 1
  return days
}

export function reservationPrice(listing, startDate, endDate) {
  if (listing.price_unit === "day") {
    return daysBetween(startDate, endDate) * Number(listing.price)
  }
  // Hours and fixed prices are charged once in this simple version.
  return Number(listing.price)
}

// String comparison is safe for YYYY-MM-DD, and a round-trip rejects dates such
// as 2026-02-31 that Date.parse would otherwise roll over.
export function isIsoDate(value) {
  if (typeof value !== "string" || !ISO_DATE.test(value)) return false
  const parsed = new Date(`${value}T00:00:00Z`)
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value
}

export function todayIso() {
  return new Date().toISOString().slice(0, 10)
}

export function validateReservationInput({ listing_id: listingId, start_date: startDate, end_date: endDate }) {
  const problems = []

  if (!Number.isInteger(Number(listingId)) || Number(listingId) < 1) {
    problems.push("listing_id must be a positive integer")
  }
  if (!isIsoDate(startDate)) problems.push("start_date must be a valid date (YYYY-MM-DD)")
  if (!isIsoDate(endDate)) problems.push("end_date must be a valid date (YYYY-MM-DD)")
  if (problems.length === 0 && endDate < startDate) {
    problems.push("end_date must not be before start_date")
  }

  return problems
}

// Reasons a valid-looking date range still cannot be booked. These map to a
// 409 with the stable code unavailable_dates, separate from malformed input.
export function availabilityProblems(listing, startDate, endDate, today = todayIso()) {
  if (!isIsoDate(startDate) || !isIsoDate(endDate)) return []

  const problems = []
  if (startDate < today) problems.push("start_date must not be in the past")
  if (listing.available_from && startDate < listing.available_from) {
    problems.push("start_date is before the listing becomes available")
  }
  if (listing.available_to && endDate > listing.available_to) {
    problems.push("end_date is after the listing is no longer available")
  }
  return problems
}

// Inclusive overlap: an existing range touching either boundary conflicts.
export function datesOverlap(firstStart, firstEnd, secondStart, secondEnd) {
  return firstStart <= secondEnd && secondStart <= firstEnd
}

// The database exclusion constraint is the race-safe guard; this check exists
// so the common case returns a clear 409 instead of a Postgres error.
export async function hasReservationConflict(supabase, listingId, startDate, endDate) {
  const { data, error } = await supabase
    .from("reservations")
    .select("id")
    .eq("listing_id", listingId)
    .in("status", ["pending", "confirmed"])
    .lte("start_date", endDate)
    .gte("end_date", startDate)
    .limit(1)

  if (error) throw error
  return (data ?? []).length > 0
}

export async function createReservation(supabase, { listing, requesterId, startDate, endDate }) {
  const { data: reservation, error } = await supabase
    .from("reservations")
    .insert({
      listing_id: listing.id,
      requester_id: requesterId,
      start_date: startDate,
      end_date: endDate,
      price: reservationPrice(listing, startDate, endDate),
    })
    .select()
    .single()
  if (error) throw error

  // Reservations also feed recommendations; a history failure must not undo a
  // booking that already succeeded. The PostgREST query builder is thenable but
  // has no .catch(), so this needs a real try/catch.
  try {
    const { error: historyError } = await supabase
      .from("user_history")
      .insert({ user_id: requesterId, listing_id: listing.id, action: "reserve" })
    if (historyError) console.warn(`history entry not saved: ${historyError.message ?? historyError}`)
  } catch (cause) {
    console.warn(`history entry not saved: ${cause.message ?? cause}`)
  }

  return reservation
}

// Cancelling is a status change, not a delete: the row stays for both sides.
export async function cancelReservation(supabase, { id, userId }) {
  const { data: reservation, error } = await supabase
    .from("reservations")
    .select("id, requester_id, status, listings(owner_id)")
    .eq("id", id)
    .maybeSingle()
  if (error) throw error
  if (!reservation) return { status: "not_found" }

  const listing = Array.isArray(reservation.listings)
    ? reservation.listings[0]
    : reservation.listings
  const isParty = reservation.requester_id === userId || listing?.owner_id === userId
  if (!isParty) return { status: "forbidden" }
  if (reservation.status === "cancelled") return { status: "already_cancelled", reservation }
  if (reservation.status !== "pending" && reservation.status !== "confirmed") {
    return { status: "invalid_status" }
  }

  const { data: updated, error: updateError } = await supabase
    .from("reservations")
    .update({ status: "cancelled" })
    .eq("id", id)
    .select()
    .single()
  if (updateError) throw updateError

  return { status: "ok", reservation: updated }
}
