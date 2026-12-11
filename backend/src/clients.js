import { createClient } from "@supabase/supabase-js"
import { QdrantClient } from "@qdrant/js-client-rest"

export const COLLECTION = "items"

// Re-exported so callers have one place to look for the model used in queries.
export { EMBEDDING_MODEL as MODEL } from "./points.js"

// The secret key bypasses RLS, so it must never reach the app.
export function createSupabaseClient(env = process.env) {
  if (!env.SUPABASE_URL || !env.SUPABASE_SECRET_KEY) {
    throw new Error("SUPABASE_URL and SUPABASE_SECRET_KEY are required in backend/.env")
  }
  return createClient(env.SUPABASE_URL, env.SUPABASE_SECRET_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
}

export function createQdrantClient(env = process.env) {
  if (!env.QDRANT_URL) throw new Error("QDRANT_URL is required in backend/.env")
  return new QdrantClient({ url: env.QDRANT_URL, apiKey: env.QDRANT_API_KEY })
}
