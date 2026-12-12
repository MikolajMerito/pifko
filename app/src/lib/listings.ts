import { api } from "./api"
import { supabase } from "./supabase"

export type Listing = {
  id: number
  owner_id: string
  category_id: number
  type: "item" | "service"
  title: string
  description: string
  price: number
  price_unit: "day" | "hour" | "fixed"
  city: string
  status: string
  available_from?: string | null
  available_to?: string | null
  score?: number
}

export type Owner = { id: string; name: string; city: string; rating: number }

export type Category = { id: number; name: string }

const COLUMNS =
  "id, owner_id, category_id, type, title, description, price, price_unit, city, status, available_from, available_to"

export const UNIT_LABEL: Record<Listing["price_unit"], string> = {
  day: "za dzień",
  hour: "za godzinę",
  fixed: "całość",
}

export const TYPE_LABEL: Record<Listing["type"], string> = {
  item: "Przedmiot",
  service: "Usługa",
}

export async function listCategories(): Promise<Category[]> {
  const { data, error } = await supabase.from("categories").select("id, name").order("name")
  if (error) throw error
  return data ?? []
}

// Available listings, newest seeds first. Reading the catalog goes straight to
// Supabase; only semantic search and writes need the backend.
export async function listListings(): Promise<Listing[]> {
  const { data, error } = await supabase
    .from("listings")
    .select(COLUMNS)
    .eq("status", "available")
    .order("id")

  if (error) throw error
  return data ?? []
}

export type ListingInput = {
  title: string
  description: string
  type: "item" | "service"
  category_id: number
  price: number
  price_unit: "day" | "hour" | "fixed"
  city: string
  available_from?: string | null
  available_to?: string | null
}

// The backend creates the embedding in the same request, so a listing saved
// here is immediately searchable.
export async function createListing(input: ListingInput): Promise<Listing> {
  const data = await api<{ listing: Listing }>("/listings", { method: "POST", body: input })
  return data.listing
}

export async function updateListing(id: number, patch: Partial<ListingInput> & { status?: string }) {
  const data = await api<{ listing: Listing }>(`/listings/${id}`, { method: "PATCH", body: patch })
  return data.listing
}

export async function listMyListings(): Promise<Listing[]> {
  const { data: session } = await supabase.auth.getSession()
  const userId = session.session?.user.id
  if (!userId) throw new Error("no-session")

  const { data, error } = await supabase
    .from("listings")
    .select(COLUMNS)
    .eq("owner_id", userId)
    .order("id")

  if (error) throw error
  return data ?? []
}

export async function getListing(id: number): Promise<Listing | null> {
  const { data, error } = await supabase
    .from("listings")
    .select(COLUMNS)
    .eq("id", id)
    .maybeSingle()

  if (error) throw error
  return data
}

export type SearchFilters = {
  q?: string
  city?: string
  categoryId?: number | null
  maxPrice?: number | null
}

export async function searchListings(filters: SearchFilters): Promise<Listing[]> {
  const params = new URLSearchParams()
  if (filters.q) params.set("q", filters.q)
  if (filters.city) params.set("city", filters.city)
  if (filters.categoryId != null) params.set("category_id", String(filters.categoryId))
  if (filters.maxPrice != null) params.set("max_price", String(filters.maxPrice))

  const data = await api<{ items: Listing[] }>(`/listings/search?${params.toString()}`)
  return data.items
}

export async function listRecommendations(): Promise<{ source: string; items: Listing[] }> {
  return api<{ source: string; items: Listing[] }>("/listings/recommendations")
}

export async function getOwner(id: string): Promise<Owner | null> {
  const { data, error } = await supabase
    .from("users")
    .select("id, name, city, rating")
    .eq("id", id)
    .maybeSingle()

  if (error) throw error
  return data
}

// Opening a listing is the signal recommendations are later built on. A failure
// here must never block the details screen.
export async function recordView(listingId: number) {
  const { data: session } = await supabase.auth.getSession()
  const userId = session.session?.user.id
  if (!userId) return

  const { error } = await supabase
    .from("user_history")
    .insert({ user_id: userId, listing_id: listingId, action: "view" })

  if (error) throw error
}
