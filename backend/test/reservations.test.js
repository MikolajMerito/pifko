import assert from "node:assert/strict"
import { once } from "node:events"
import test from "node:test"

import { createApp } from "../src/app.js"
import {
  availabilityProblems,
  datesOverlap,
  daysBetween,
  reservationPrice,
  validateReservationInput,
} from "../src/reservations.js"

const USER = { id: "11111111-1111-1111-1111-111111111111" }
const AUTH = { authorization: "Bearer token" }

const LISTING = {
  id: 7,
  owner_id: "someone-else",
  status: "available",
  price: 40,
  price_unit: "day",
  available_from: null,
  available_to: null,
}

const BODY = { listing_id: 7, start_date: "2030-06-10", end_date: "2030-06-12" }

function fakeSupabase({
  listing = LISTING,
  conflicts = [],
  existingReservation = null,
  insertError = null,
  historyFailure = null,
} = {}) {
  const state = { inserted: null, history: null, updated: null }
  const reservation = {
    id: 5,
    listing_id: 7,
    requester_id: USER.id,
    start_date: BODY.start_date,
    end_date: BODY.end_date,
    price: 120,
    status: "pending",
  }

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
                single: async () => ({
                  data: insertError ? null : { ...row, id: 5, status: "pending" },
                  error: insertError,
                }),
              }),
            }
          },
          select(columns) {
            // Cancelling loads the row with its listing owner; booking checks
            // for overlapping reservations.
            if (String(columns).includes("requester_id")) {
              return {
                eq: () => ({ maybeSingle: async () => ({ data: existingReservation, error: null }) }),
              }
            }
            return {
              eq: () => ({
                in: () => ({
                  lte: () => ({
                    gte: () => ({
                      limit: async () => ({ data: conflicts, error: null }),
                    }),
                  }),
                }),
              }),
            }
          },
          update(row) {
            state.updated = row
            return {
              eq: () => ({
                select: () => ({
                  single: async () => ({ data: { ...reservation, ...row }, error: null }),
                }),
              }),
            }
          },
        }
      }
      // The real PostgREST builder is thenable but has no .catch(); the fake
      // deliberately does the same so a regression fails here.
      return {
        insert(row) {
          state.history = row
          return {
            then(resolve, reject) {
              return Promise.resolve({ error: historyFailure }).then(resolve, reject)
            },
          }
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

function cancel(base, id) {
  return fetch(`${base}/reservations/${id}/cancel`, { method: "PATCH", headers: AUTH })
}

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
  const problems = validateReservationInput({ listing_id: 7, start_date: "2030-06-14", end_date: "2030-06-12" })
  assert.deepEqual(problems, ["end_date must not be before start_date"])
})

test("rejects dates that are not ISO and dates that do not exist", () => {
  const problems = validateReservationInput({ listing_id: 7, start_date: "10.06.2030", end_date: "2030-02-31" })
  assert.deepEqual(problems, [
    "start_date must be a valid date (YYYY-MM-DD)",
    "end_date must be a valid date (YYYY-MM-DD)",
  ])
})

test("treats touching ranges as overlapping", () => {
  assert.equal(datesOverlap("2030-06-10", "2030-06-12", "2030-06-12", "2030-06-14"), true)
  assert.equal(datesOverlap("2030-06-10", "2030-06-12", "2030-06-13", "2030-06-14"), false)
})

test("flags past dates and dates outside the listing availability", () => {
  const listing = { ...LISTING, available_from: "2030-07-01", available_to: "2030-07-31" }
  assert.deepEqual(availabilityProblems(listing, "2030-06-01", "2030-07-02", "2030-06-15"), [
    "start_date must not be in the past",
    "start_date is before the listing becomes available",
  ])
  assert.deepEqual(availabilityProblems(listing, "2030-07-30", "2030-08-02", "2030-06-15"), [
    "end_date is after the listing is no longer available",
  ])
})

test("requires a token", async (t) => {
  const base = await start(t)
  const response = await fetch(`${base}/reservations`, { method: "POST" })

  assert.equal(response.status, 401)
})

test("rejects invalid dates with field-level problems", async (t) => {
  const base = await start(t)
  const response = await post(base, { listing_id: 7, start_date: "soon", end_date: "2030-06-14" })
  const body = await response.json()

  assert.equal(response.status, 400)
  assert.equal(body.error, "invalid_reservation")
  assert.ok(body.problems.includes("start_date must be a valid date (YYYY-MM-DD)"))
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

test("refuses dates outside the listing availability", async (t) => {
  const listing = { ...LISTING, available_from: "2030-07-01", available_to: "2030-07-31" }
  const base = await start(t, fakeSupabase({ listing }))
  const response = await post(base, { ...BODY, start_date: "2030-06-01", end_date: "2030-07-02" })
  const body = await response.json()

  assert.equal(response.status, 409)
  assert.equal(body.error, "unavailable_dates")
  assert.ok(body.problems.includes("start_date is before the listing becomes available"))
})

test("refuses overlapping reservations with a stable code", async (t) => {
  const base = await start(t, fakeSupabase({ conflicts: [{ id: 4 }] }))
  const response = await post(base, BODY)

  assert.equal(response.status, 409)
  assert.deepEqual(await response.json(), { error: "date_conflict" })
})

test("maps a database exclusion violation to date_conflict", async (t) => {
  const base = await start(t, fakeSupabase({ insertError: { code: "23P01" } }))
  const response = await post(base, BODY)

  assert.equal(response.status, 409)
  assert.deepEqual(await response.json(), { error: "date_conflict" })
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

test("a failed history entry does not undo the reservation", async (t) => {
  const supabase = fakeSupabase({ historyFailure: { message: "history down" } })
  const base = await start(t, supabase)

  const response = await post(base, BODY)

  assert.equal(response.status, 201)
  assert.equal(supabase.state.inserted.requester_id, USER.id)
})

test("cancels a reservation through the backend", async (t) => {
  const existing = {
    id: 5,
    requester_id: USER.id,
    status: "pending",
    listings: { owner_id: "someone-else" },
  }
  const supabase = fakeSupabase({ existingReservation: existing })
  const base = await start(t, supabase)

  const response = await cancel(base, 5)
  const body = await response.json()

  assert.equal(response.status, 200)
  assert.equal(body.reservation.status, "cancelled")
  assert.deepEqual(supabase.state.updated, { status: "cancelled" })
})

test("forbids cancelling someone else's reservation", async (t) => {
  const existing = {
    id: 5,
    requester_id: "22222222-2222-2222-2222-222222222222",
    status: "pending",
    listings: { owner_id: "33333333-3333-3333-3333-333333333333" },
  }
  const base = await start(t, fakeSupabase({ existingReservation: existing }))
  const response = await cancel(base, 5)

  assert.equal(response.status, 403)
})

test("returns 404 when cancelling a missing reservation", async (t) => {
  const base = await start(t, fakeSupabase({ existingReservation: null }))
  const response = await cancel(base, 5)

  assert.equal(response.status, 404)
})
