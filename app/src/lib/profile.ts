import { supabase } from "./supabase"

export type Profile = {
  id: string
  email: string
  name: string
  city: string
  rating: number
}

export type Activity = {
  listings: number
  reservations: number
  views: number
}

async function currentUser() {
  const { data } = await supabase.auth.getSession()
  const user = data.session?.user
  if (!user) throw new Error("no-session")
  return user
}

export async function getProfile(): Promise<Profile> {
  const user = await currentUser()
  const { data, error } = await supabase
    .from("users")
    .select("id, email, name, city, rating")
    .eq("id", user.id)
    .maybeSingle()

  if (error) throw error

  // The registration trigger normally creates the row. The fallback keeps the
  // form usable on a project where the hardening migration has not run yet.
  return data ?? { id: user.id, email: user.email ?? "", name: "", city: "", rating: 0 }
}

export async function saveProfile({ name, city }: { name: string; city: string }) {
  const user = await currentUser()
  // Registration creates the row through a database trigger; only the display
  // fields are writable. Upsert would also try to rewrite email and id.
  const { data, error } = await supabase
    .from("users")
    .update({ name: name.trim(), city: city.trim() })
    .eq("id", user.id)
    .select("id")
    .maybeSingle()

  if (error) throw error
  if (!data) throw new Error("profile_missing")
}

export async function getActivity(): Promise<Activity> {
  const user = await currentUser()
  const options = { count: "exact" as const, head: true }

  const [listings, reservations, views] = await Promise.all([
    supabase.from("listings").select("id", options).eq("owner_id", user.id),
    supabase.from("reservations").select("id", options).eq("requester_id", user.id),
    supabase.from("user_history").select("id", options).eq("user_id", user.id).eq("action", "view"),
  ])

  return {
    listings: listings.count ?? 0,
    reservations: reservations.count ?? 0,
    views: views.count ?? 0,
  }
}
