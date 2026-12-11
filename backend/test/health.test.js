import assert from "node:assert/strict"
import { once } from "node:events"
import test from "node:test"

import { createApp } from "../src/app.js"

async function start(t) {
  // The health route needs no services, so empty stubs are enough.
  const server = createApp({ supabase: {}, qdrant: {} }).listen(0, "127.0.0.1")
  t.after(() => server.close())
  await once(server, "listening")
  return `http://127.0.0.1:${server.address().port}`
}

test("GET /health answers ok", async (t) => {
  const base = await start(t)
  const response = await fetch(`${base}/health`)

  assert.equal(response.status, 200)
  assert.match(response.headers.get("content-type") ?? "", /application\/json/)
  assert.deepEqual(await response.json(), { ok: true })
})

test("an unknown route is not answered with 200", async (t) => {
  const base = await start(t)
  const response = await fetch(`${base}/does-not-exist`)

  assert.equal(response.status, 404)
})
