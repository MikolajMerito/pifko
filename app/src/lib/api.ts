import { supabase } from "./supabase"

const API_URL = process.env.EXPO_PUBLIC_API_URL

export type ApiError = Error & {
  code?: string
  status?: number
  problems?: string[]
}

// Backend error codes are stable English identifiers; the app translates them.
const MESSAGES: Record<string, string> = {
  own_listing: "Nie możesz zarezerwować własnej oferty.",
  unavailable: "Oferta jest obecnie niedostępna.",
  unavailable_dates: "Wybrane daty są poza dostępnością oferty.",
  date_conflict: "Te daty są już zarezerwowane. Wybierz inne.",
  invalid_reservation: "Sprawdź daty rezerwacji.",
  invalid_reservation_status: "Tej rezerwacji nie można już anulować.",
  invalid_item_id: "Nieprawidłowy identyfikator oferty.",
  invalid_listing: "Sprawdź dane oferty.",
  profile_missing: "Nie znaleziono profilu. Wyloguj się i zaloguj ponownie.",
  "no-session": "Zaloguj się ponownie.",
  invalid_filter: "Sprawdź filtry wyszukiwania.",
  not_found: "Nie znaleziono oferty.",
  forbidden: "Nie masz uprawnień do tej operacji.",
  missing_token: "Zaloguj się ponownie.",
  invalid_token: "Sesja wygasła. Zaloguj się ponownie.",
  internal: "Błąd serwera. Spróbuj ponownie.",
}

export function apiErrorMessage(error: unknown, fallback: string): string {
  const apiError = error as ApiError | null
  // Backend codes live in `code`; local guard errors use `message`.
  const key = apiError?.code ?? apiError?.message
  return (key && MESSAGES[key]) || fallback
}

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

  const text = await response.text()
  let payload: unknown = null
  try {
    payload = text ? JSON.parse(text) : null
  } catch {
    payload = null
  }

  if (!response.ok) {
    const body = payload as { error?: string; problems?: string[] } | null
    const error = new Error(body?.error ?? `api-${response.status}`) as ApiError
    error.code = body?.error
    error.status = response.status
    error.problems = body?.problems
    throw error
  }

  return payload as T
}
