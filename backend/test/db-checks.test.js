import assert from "node:assert/strict"
import test from "node:test"

import { auditSchema } from "../src/db-checks.js"

const OWN = (column) => `(select auth.uid()) = ${column}`

const TABLES = ["categories", "users", "listings", "user_history", "reservations"].map(
  (tablename) => ({
    tablename,
    rowsecurity: true,
  }),
)

function policiesFor(tablename, { selectRoles, selectQual, ownerColumn = null }) {
  const policies = [
    {
      tablename,
      policyname: `${tablename}_read`,
      cmd: "SELECT",
      roles: selectRoles,
      qual: selectQual,
      with_check: null,
    },
  ]
  if (ownerColumn) {
    policies.push(
      {
        tablename,
        policyname: `${tablename}_insert`,
        cmd: "INSERT",
        roles: "authenticated",
        qual: null,
        with_check: OWN(ownerColumn),
      },
      {
        tablename,
        policyname: `${tablename}_update`,
        cmd: "UPDATE",
        roles: "authenticated",
        qual: OWN(ownerColumn),
        with_check: OWN(ownerColumn),
      },
      {
        tablename,
        policyname: `${tablename}_delete`,
        cmd: "DELETE",
        roles: "authenticated",
        qual: OWN(ownerColumn),
        with_check: null,
      },
    )
  }
  return policies
}

const POLICIES = [
  ...policiesFor("categories", { selectRoles: "anon,authenticated", selectQual: "true" }),
  ...policiesFor("users", { selectRoles: "authenticated", selectQual: "true", ownerColumn: "id" }),
  ...policiesFor("listings", {
    selectRoles: "anon,authenticated",
    selectQual: "true",
    ownerColumn: "owner_id",
  }),
  {
    tablename: "user_history",
    policyname: "user_history_own_read",
    cmd: "SELECT",
    roles: "authenticated",
    qual: OWN("user_id"),
    with_check: null,
  },
  {
    tablename: "user_history",
    policyname: "user_history_own_insert",
    cmd: "INSERT",
    roles: "authenticated",
    qual: null,
    with_check: OWN("user_id"),
  },
  ...["SELECT", "UPDATE"].map((cmd) => ({
    tablename: "reservations",
    policyname: `reservations_parties_${cmd === "SELECT" ? "read" : "update"}`,
    cmd,
    roles: "authenticated",
    qual: OWN("requester_id"),
    with_check: cmd === "UPDATE" ? OWN("requester_id") : null,
  })),
  {
    tablename: "reservations",
    policyname: "reservations_own_insert",
    cmd: "INSERT",
    roles: "authenticated",
    qual: null,
    with_check: OWN("requester_id"),
  },
]

const COLUMNS = [
  { tablename: "categories", columnname: "id" },
  { tablename: "categories", columnname: "name" },
  ...["id", "email", "name", "city", "rating"].map((columnname) => ({ tablename: "users", columnname })),
  ...[
    "id",
    "owner_id",
    "category_id",
    "type",
    "title",
    "description",
    "price",
    "price_unit",
    "city",
    "status",
    "available_from",
    "available_to",
  ].map((columnname) => ({ tablename: "listings", columnname })),
  ...["id", "user_id", "listing_id", "action", "created_at"].map((columnname) => ({
    tablename: "user_history",
    columnname,
  })),
  ...["id", "listing_id", "requester_id", "start_date", "end_date", "price", "status"].map(
    (columnname) => ({ tablename: "reservations", columnname }),
  ),
]

const GOOD = { tables: TABLES, policies: POLICIES, columns: COLUMNS }

function withPolicy(name, changes) {
  return {
    ...GOOD,
    policies: POLICIES.map((policy) => (policy.policyname === name ? { ...policy, ...changes } : policy)),
  }
}

test("accepts the schema the migrations create", () => {
  const result = auditSchema(GOOD)

  assert.equal(result.ok, true)
  assert.deepEqual(result.problems, [])
})

test("ignores row, policy and role order", () => {
  const result = auditSchema({
    tables: [...TABLES].reverse(),
    policies: [
      ...POLICIES.filter((policy) => policy.policyname !== "categories_read"),
      { ...POLICIES.find((policy) => policy.policyname === "categories_read"), roles: "authenticated,anon" },
    ],
    columns: [...COLUMNS].reverse(),
  })

  assert.equal(result.ok, true)
})

test("reports a missing table and its policies", () => {
  const result = auditSchema({
    tables: TABLES.filter((table) => table.tablename !== "user_history"),
    policies: POLICIES.filter((policy) => policy.tablename !== "user_history"),
    columns: COLUMNS,
  })

  assert.deepEqual(result.problems, [
    "public.user_history is missing",
    "public.user_history has no SELECT policy for authenticated",
    "public.user_history has no INSERT policy for authenticated",
  ])
})

test("reports RLS left disabled", () => {
  const result = auditSchema({
    ...GOOD,
    tables: TABLES.map((table) =>
      table.tablename === "listings" ? { ...table, rowsecurity: false } : table,
    ),
  })

  assert.deepEqual(result.problems, ["RLS is disabled on public.listings"])
})

test("reports a policy granted to the wrong role", () => {
  const result = auditSchema(withPolicy("categories_read", { roles: "authenticated" }))

  assert.deepEqual(result.problems, [
    "public.categories has no SELECT policy for anon, authenticated",
    "unexpected policy categories.categories_read (SELECT)",
  ])
})

test("reports a missing delete policy", () => {
  const result = auditSchema({
    ...GOOD,
    policies: POLICIES.filter((policy) => policy.policyname !== "users_delete"),
  })

  assert.deepEqual(result.problems, ["public.users has no DELETE policy for authenticated"])
})

test("rejects a read policy that exposes every user's history", () => {
  const result = auditSchema(withPolicy("user_history_own_read", { qual: "true" }))

  assert.deepEqual(result.problems, [
    "SELECT policy on user_history does not restrict rows to their owner",
  ])
})

test("rejects an insert policy without an ownership check", () => {
  const result = auditSchema(withPolicy("reservations_own_insert", { with_check: null }))

  assert.deepEqual(result.problems, [
    "INSERT policy on reservations does not check ownership of new rows",
  ])
})

test("rejects an extra anonymous policy even when the expected ones exist", () => {
  const result = auditSchema({
    ...GOOD,
    policies: [
      ...POLICIES,
      {
        tablename: "user_history",
        policyname: "user_history_anon",
        cmd: "SELECT",
        roles: "anon",
        qual: "true",
        with_check: null,
      },
    ],
  })

  assert.deepEqual(result.problems, [
    "unexpected policy user_history.user_history_anon (SELECT)",
  ])
})

test("rejects a listings write policy that ignores the owner", () => {
  const result = auditSchema(withPolicy("listings_update", { qual: "true" }))

  assert.deepEqual(result.problems, [
    "UPDATE policy on listings does not restrict rows to their owner",
  ])
})

test("rejects a write policy on a read-only table", () => {
  const result = auditSchema({
    ...GOOD,
    policies: [
      ...POLICIES,
      {
        tablename: "categories",
        policyname: "categories_insert",
        cmd: "INSERT",
        roles: "authenticated",
        qual: null,
        with_check: "true",
      },
    ],
  })

  assert.deepEqual(result.problems, ["unexpected policy categories.categories_insert (INSERT)"])
})

test("requires profiles to be readable by signed-in users", () => {
  const result = auditSchema(withPolicy("users_read", { qual: OWN("id") }))

  assert.deepEqual(result.problems, ["users read policy is not public"])
})

test("mentions policies on other tables without failing", () => {
  const result = auditSchema({
    ...GOOD,
    policies: [
      ...POLICIES,
      { tablename: "notes", policyname: "notes_read", cmd: "SELECT", roles: "anon", qual: "true" },
    ],
  })

  assert.equal(result.ok, true)
  assert.deepEqual(result.notes, ["policy notes.notes_read is not described by this script"])
})

test("treats an empty database as fully missing", () => {
  const result = auditSchema({ tables: [], policies: [] })

  assert.equal(result.ok, false)
  assert.deepEqual(result.problems.slice(0, 2), [
    "public.categories is missing",
    "public.users is missing",
  ])
})

test("reports a required column the migration did not add", () => {
  const result = auditSchema({
    ...GOOD,
    columns: COLUMNS.filter(
      (column) => !(column.tablename === "listings" && column.columnname === "available_from"),
    ),
  })

  assert.deepEqual(result.problems, ["public.listings has no column available_from"])
})

test("ignores extra columns from an older project", () => {
  const result = auditSchema({
    ...GOOD,
    columns: [...COLUMNS, { tablename: "listings", columnname: "legacy_note" }],
  })

  assert.equal(result.ok, true)
  assert.deepEqual(result.notes, [])
})
