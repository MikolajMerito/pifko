import { supabase } from "./supabase"

const API_URL = process.env.EXPO_PUBLIC_API_URL

// Calls the Express API with the logged-in user's token. On the phone the API
// URL must be the computer's LAN address: localhost means the phone itself.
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
