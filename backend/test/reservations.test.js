import assert from "node:assert/strict"
import { once } from "node:events"
import test from "node:test"

import { createApp } from "../src/app.js"
import { daysBetween, reservationPrice, validateReservationInput } from "../src/reservations.js"

const USER = { id: "11111111-1111-1111-1111-111111111111" }
const AUTH = { authorization: "Bearer token" }

const LISTING = {
  id: 7,
  owner_id: "someone-else",
  status: "available",
  price: 40,
  price_unit: "day",
}

function fakeSupabase({ listing = LISTING } = {}) {
  const state = { inserted: null, history: null }
  return {
    state,
    auth: { getUser: async () => ({ data: { user: USER }, error: null }) },
    from(table) {
      if (table === "listings") {
        return {
          select: () => ({
            eq: () => ({
              maybeSingle: async () => ({ data: listing, error: null }),
            }),
          }),
        }
      }
      if (table === "reservations") {
        return {
          insert(row) {
            state.inserted = row
            return {
              select: () => ({
                single: async () => ({ data: { ...row, id: 5, status: "pending" }, error: null }),
              }),
            }
          },
        }
      }
      return {
        insert: async (row) => {
          state.history = row
          return { error: null }
        },
      }
    },
  }
}

async function start(t, supabase = fakeSupabase()) {
  const server = createApp({ supabase, qdrant: {} }).listen(0, "127.0.0.1")
  t.after(() => server.close())
  await once(server, "listening")
  return `http://127.0.0.1:${server.address().port}`
}

function post(base, body) {
  return fetch(`${base}/reservations`, {
    method: "POST",
    headers: { ...AUTH, "content-type": "application/json" },
    body: JSON.stringify(body),
  })
}

const BODY = { listing_id: 7, start_date: "2026-12-12", end_date: "2026-12-14" }

test("counts both the first and the last day", () => {
  assert.equal(daysBetween("2026-12-12", "2026-12-12"), 1)
  assert.equal(daysBetween("2026-12-12", "2026-12-14"), 3)
})

test("multiplies daily price by the number of days", () => {
  assert.equal(reservationPrice(LISTING, "2026-12-12", "2026-12-14"), 120)
})

test("charges fixed and hourly prices once", () => {
  assert.equal(reservationPrice({ ...LISTING, price_unit: "fixed" }, "2026-12-12", "2026-12-14"), 40)
  assert.equal(reservationPrice({ ...LISTING, price_unit: "hour" }, "2026-12-12", "2026-12-14"), 40)
})

test("rejects dates in the wrong order", () => {
  const problems = validateReservationInput({ listing_id: 7, start_date: "2026-12-14", end_date: "2026-12-12" })
  assert.deepEqual(problems, ["end_date must not be before start_date"])
})

test("requires a token", async (t) => {
  const base = await start(t)
  const response = await fetch(`${base}/reservations`, { method: "POST" })

  assert.equal(response.status, 401)
})

test("rejects invalid dates with field-level problems", async (t) => {
  const base = await start(t)
  const response = await post(base, { listing_id: 7, start_date: "soon", end_date: "2026-12-14" })
  const body = await response.json()

  assert.equal(response.status, 400)
  assert.equal(body.error, "invalid_reservation")
  assert.ok(body.problems.includes("start_date must be a valid date"))
})

test("refuses to book your own listing", async (t) => {
  const base = await start(t, fakeSupabase({ listing: { ...LISTING, owner_id: USER.id } }))
  const response = await post(base, BODY)

  assert.equal(response.status, 403)
  assert.deepEqual(await response.json(), { error: "own_listing" })
})

test("refuses to book an unavailable listing", async (t) => {
  const base = await start(t, fakeSupabase({ listing: { ...LISTING, status: "unavailable" } }))
  const response = await post(base, BODY)

  assert.equal(response.status, 409)
  assert.deepEqual(await response.json(), { error: "unavailable" })
})

test("returns 404 for a listing that does not exist", async (t) => {
  const base = await start(t, fakeSupabase({ listing: null }))
  const response = await post(base, BODY)

  assert.equal(response.status, 404)
})

test("creates the reservation with a server-side price and a history entry", async (t) => {
  const supabase = fakeSupabase()
  const base = await start(t, supabase)

  const response = await post(base, BODY)
  const body = await response.json()

  assert.equal(response.status, 201)
  assert.equal(body.reservation.id, 5)
  assert.equal(body.reservation.price, 120)
  assert.equal(body.reservation.status, "pending")

  assert.equal(supabase.state.inserted.requester_id, USER.id)
  assert.deepEqual(supabase.state.history, {
    user_id: USER.id,
    listing_id: 7,
    action: "reserve",
  })
})
