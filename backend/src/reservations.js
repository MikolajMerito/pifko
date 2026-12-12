// Price rules for a reservation. Dates are inclusive: 12–14 December is 3 days.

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

export function validateReservationInput({ listing_id: listingId, start_date: startDate, end_date: endDate }) {
  const problems = []

  if (!Number.isInteger(Number(listingId)) || Number(listingId) < 1) {
    problems.push("listing_id must be a positive integer")
  }
  if (!startDate || Number.isNaN(Date.parse(startDate))) problems.push("start_date must be a valid date")
  if (!endDate || Number.isNaN(Date.parse(endDate))) problems.push("end_date must be a valid date")
  if (problems.length === 0 && Date.parse(endDate) < Date.parse(startDate)) {
    problems.push("end_date must not be before start_date")
  }

  return problems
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
  // booking that already succeeded.
  await supabase
    .from("user_history")
    .insert({ user_id: requesterId, listing_id: listing.id, action: "reserve" })
    .catch(() => {})

  return reservation
}
