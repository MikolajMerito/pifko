import { api } from "./api"
import { supabase } from "./supabase"
import type { Listing } from "./listings"

export type Reservation = {
  id: number
  listing_id: number
  requester_id: string
  start_date: string
  end_date: string
  price: number
  status: "pending" | "confirmed" | "cancelled"
  // PostgREST types a to-one join as an array even when it returns an object.
  listings?: { title: string } | { title: string }[] | null
}

export function reservationTitle(reservation: Reservation): string {
  const relation = reservation.listings
  if (Array.isArray(relation)) return relation[0]?.title ?? `Oferta #${reservation.listing_id}`
  return relation?.title ?? `Oferta #${reservation.listing_id}`
}

export function daysBetween(startDate: string, endDate: string) {
  return Math.floor((Date.parse(endDate) - Date.parse(startDate)) / 86400000) + 1
}

// Same rule as the backend: daily price times days, everything else once.
export function priceFor(listing: Listing, startDate: string, endDate: string): number | null {
  if (!startDate || !endDate) return null
  const days = daysBetween(startDate, endDate)
  if (!Number.isFinite(days) || days < 1) return null
  return listing.price_unit === "day" ? days * listing.price : listing.price
}

export async function createReservation(input: {
  listingId: number
  startDate: string
  endDate: string
}): Promise<Reservation> {
  const data = await api<{ reservation: Reservation }>("/reservations", {
    method: "POST",
    body: {
      listing_id: input.listingId,
      start_date: input.startDate,
      end_date: input.endDate,
    },
  })
  return data.reservation
}

export async function listMyReservations(): Promise<Reservation[]> {
  const { data: session } = await supabase.auth.getSession()
  const userId = session.session?.user.id
  if (!userId) throw new Error("no-session")

  const { data, error } = await supabase
    .from("reservations")
    .select("id, listing_id, requester_id, start_date, end_date, price, status, listings(title)")
    .eq("requester_id", userId)
    .order("start_date")

  if (error) throw error
  return data ?? []
}

export async function cancelReservation(id: number) {
  const { error } = await supabase.from("reservations").update({ status: "cancelled" }).eq("id", id)
  if (error) throw error
}
