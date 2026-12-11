import assert from "node:assert/strict"
import { once } from "node:events"
import test from "node:test"

import express from "express"

import { createRequireUser } from "../src/auth.js"

const USER = { id: "11111111-1111-1111-1111-111111111111" }

function appWith(supabase) {
  const app = express()
  app.get("/protected", createRequireUser(supabase), (req, res) => {
    res.json({ userId: req.user.id })
  })
  app.use((error, req, res, next) => {
    res.status(500).json({ error: "internal" })
  })
  return app
}

async function start(t, supabase) {
  const server = appWith(supabase).listen(0, "127.0.0.1")
  t.after(() => server.close())
  await once(server, "listening")
  return `http://127.0.0.1:${server.address().port}`
}

function fakeSupabase(getUser) {
  return { auth: { getUser } }
}

test("rejects a request without an Authorization header", async (t) => {
  const base = await start(t, fakeSupabase(async () => ({ data: { user: USER }, error: null })))
  const response = await fetch(`${base}/protected`)

  assert.equal(response.status, 401)
  assert.deepEqual(await response.json(), { error: "missing_token" })
})

test("rejects a header that is not a Bearer token", async (t) => {
  const base = await start(t, fakeSupabase(async () => ({ data: { user: USER }, error: null })))
  const response = await fetch(`${base}/protected`, { headers: { authorization: "Token abc" } })

  assert.equal(response.status, 401)
  assert.deepEqual(await response.json(), { error: "missing_token" })
})

test("rejects an empty Bearer token", async (t) => {
  const base = await start(t, fakeSupabase(async () => ({ data: { user: USER }, error: null })))
  const response = await fetch(`${base}/protected`, { headers: { authorization: "Bearer " } })

  assert.equal(response.status, 401)
})

test("passes the user through when the token is valid", async (t) => {
  let seen = null
  const base = await start(
    t,
    fakeSupabase(async (token) => {
      seen = token
      return { data: { user: USER }, error: null }
    }),
  )

  const response = await fetch(`${base}/protected`, { headers: { authorization: "Bearer good-token" } })

  assert.equal(response.status, 200)
  assert.deepEqual(await response.json(), { userId: USER.id })
  assert.equal(seen, "good-token")
})

test("rejects a token Supabase refuses", async (t) => {
  const base = await start(
    t,
    fakeSupabase(async () => ({ data: { user: null }, error: { message: "invalid JWT" } })),
  )
  const response = await fetch(`${base}/protected`, { headers: { authorization: "Bearer stale" } })

  assert.equal(response.status, 401)
  assert.deepEqual(await response.json(), { error: "invalid_token" })
})

test("rejects a token that resolves to no user", async (t) => {
  const base = await start(t, fakeSupabase(async () => ({ data: { user: null }, error: null })))
  const response = await fetch(`${base}/protected`, { headers: { authorization: "Bearer empty" } })

  assert.equal(response.status, 401)
})

test("turns a Supabase failure into a 500 instead of crashing", async (t) => {
  const base = await start(
    t,
    fakeSupabase(async () => {
      throw new Error("network down")
    }),
  )
  const response = await fetch(`${base}/protected`, { headers: { authorization: "Bearer any" } })

  assert.equal(response.status, 500)
  assert.deepEqual(await response.json(), { error: "internal" })
})
