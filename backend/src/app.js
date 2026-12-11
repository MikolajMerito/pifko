import express from "express"

// Builds the Express app without listening, so tests can mount it on a random
// port. Routes are added here, one at a time.
export function createApp() {
  const app = express()

  app.use(express.json())

  app.get("/health", (req, res) => {
    res.json({ ok: true })
  })

  return app
}
