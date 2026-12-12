import { supabase } from "./supabase"

const API_URL = process.env.EXPO_PUBLIC_API_URL

export type Item = {
  id: number
  title: string
  year?: number
  category: string
  description?: string
  image_url?: string | null
  score?: number
}

// Calls the Express API with the logged-in user's token. The API URL must be
// the computer's LAN address: on the phone, localhost means the phone itself.
export async function api<T>(path: string): Promise<T> {
  const { data } = await supabase.auth.getSession()
  const token = data.session?.access_token
  if (!token) throw new Error("no-session")

  const response = await fetch(`${API_URL}${path}`, {
    headers: { Authorization: `Bearer ${token}` },
  })
  if (!response.ok) throw new Error(`api-${response.status}`)

  return response.json() as Promise<T>
}

// The catalog is public to read, so it comes straight from Supabase.
export async function listItems(): Promise<Item[]> {
  const { data, error } = await supabase
    .from("items")
    .select("id, title, year, description, category, image_url")
    .order("id")

  if (error) throw error
  return data ?? []
}

// Semantic search: the API embeds the text, so results need not share any words
// with the query.
export async function searchItems(query: string): Promise<Item[]> {
  const data = await api<{ items: Item[] }>(`/search?q=${encodeURIComponent(query)}`)
  return data.items
}

// Ratings are written directly to Supabase; RLS allows only the user's own rows.
export async function rate(itemId: number, value: 1 | -1) {
  const { data } = await supabase.auth.getSession()
  const userId = data.session?.user.id
  if (!userId) throw new Error("no-session")

  const { error } = await supabase
    .from("interactions")
    .upsert({ user_id: userId, item_id: itemId, value })

  if (error) throw error
}
