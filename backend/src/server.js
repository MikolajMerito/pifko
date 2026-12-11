import { createApp } from "./app.js"
import { createQdrantClient, createSupabaseClient } from "./clients.js"

const port = Number(process.env.PORT ?? 3000)

const app = createApp({
  supabase: createSupabaseClient(),
  qdrant: createQdrantClient(),
})

app.listen(port, () => {
  console.log(`API listening on http://localhost:${port}`)
})
