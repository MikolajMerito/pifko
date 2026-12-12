import { supabase } from "./supabase"

const API_URL = process.env.EXPO_PUBLIC_API_URL

// Calls the Express API with the logged-in user's token. On the phone the API
// URL must be the computer's LAN address: localhost means the phone itself.
export async function api<T>(
  path: string,
  options: { method?: string; body?: unknown } = {},
): Promise<T> {
  const { data } = await supabase.auth.getSession()
  const token = data.session?.access_token
  if (!token) throw new Error("no-session")

  const response = await fetch(`${API_URL}${path}`, {
    method: options.method ?? "GET",
    headers: {
      Authorization: `Bearer ${token}`,
      ...(options.body !== undefined ? { "content-type": "application/json" } : {}),
    },
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
  })
  if (!response.ok) throw new Error(`api-${response.status}`)

  return response.json() as Promise<T>
}
