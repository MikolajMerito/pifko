import "react-native-url-polyfill/auto"
import "expo-sqlite/localStorage/install"

import { createClient } from "@supabase/supabase-js"

// Only EXPO_PUBLIC_* variables reach the app. The publishable key is safe here
// because RLS limits what it can do; the secret key never leaves the backend.
export const supabase = createClient(
  process.env.EXPO_PUBLIC_SUPABASE_URL!,
  process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
  {
    auth: {
      storage: localStorage,
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: false,
    },
  },
)
