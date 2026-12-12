import assert from "node:assert/strict"
import test from "node:test"

import { auditSchema } from "../src/db-checks.js"

const OWN = (column) => `(select auth.uid()) = ${column}`

const TABLES = ["items", "categories", "interactions", "users", "listings", "user_history", "reservations"].map(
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
  ...policiesFor("items", { selectRoles: "anon,authenticated", selectQual: "true" }),
  ...policiesFor("categories", { selectRoles: "anon,authenticated", selectQual: "true" }),
  ...policiesFor("interactions", {
    selectRoles: "authenticated",
    selectQual: OWN("user_id"),
    ownerColumn: "user_id",
  }),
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
  ...["id", "title", "year", "description", "category", "image_url", "created_at"].map((columnname) => ({
    tablename: "items",
    columnname,
  })),
  { tablename: "categories", columnname: "id" },
  { tablename: "categories", columnname: "name" },
  ...["user_id", "item_id", "value", "updated_at"].map((columnname) => ({
    tablename: "interactions",
    columnname,
  })),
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
      ...POLICIES.filter((policy) => policy.tablename !== "items"),
      { ...POLICIES.find((policy) => policy.policyname === "items_read"), roles: "authenticated,anon" },
    ],
    columns: [...COLUMNS].reverse(),
  })

  assert.equal(result.ok, true)
})

test("reports a missing table and its policies", () => {
  const result = auditSchema({
    tables: TABLES.filter((table) => table.tablename !== "interactions"),
    policies: POLICIES.filter((policy) => policy.tablename !== "interactions"),
    columns: COLUMNS,
  })

  assert.deepEqual(result.problems, [
    "public.interactions is missing",
    "public.interactions has no SELECT policy for authenticated",
    "public.interactions has no INSERT policy for authenticated",
    "public.interactions has no UPDATE policy for authenticated",
    "public.interactions has no DELETE policy for authenticated",
  ])
})

test("reports RLS left disabled", () => {
  const result = auditSchema({
    ...GOOD,
    tables: TABLES.map((table) =>
      table.tablename === "items" ? { ...table, rowsecurity: false } : table,
    ),
  })

  assert.deepEqual(result.problems, ["RLS is disabled on public.items"])
})

test("reports a policy granted to the wrong role", () => {
  const result = auditSchema(withPolicy("items_read", { roles: "authenticated" }))

  assert.deepEqual(result.problems, [
    "public.items has no SELECT policy for anon, authenticated",
    "unexpected policy items.items_read (SELECT)",
  ])
})

test("reports a missing delete policy", () => {
  const result = auditSchema({
    ...GOOD,
    policies: POLICIES.filter((policy) => !(policy.tablename === "interactions" && policy.cmd === "DELETE")),
  })

  assert.deepEqual(result.problems, ["public.interactions has no DELETE policy for authenticated"])
})

test("rejects a read policy that exposes every user's ratings", () => {
  const result = auditSchema(withPolicy("interactions_read", { qual: "true" }))

  assert.deepEqual(result.problems, [
    "SELECT policy on interactions does not restrict rows to their owner",
  ])
})

test("rejects an insert policy without an ownership check", () => {
  const result = auditSchema(withPolicy("interactions_insert", { with_check: null }))

  assert.deepEqual(result.problems, [
    "INSERT policy on interactions does not check ownership of new rows",
  ])
})

test("rejects an extra anonymous policy even when the expected ones exist", () => {
  const result = auditSchema({
    ...GOOD,
    policies: [
      ...POLICIES,
      {
        tablename: "interactions",
        policyname: "interactions_anon",
        cmd: "SELECT",
        roles: "anon",
        qual: "true",
        with_check: null,
      },
    ],
  })

  assert.deepEqual(result.problems, ["unexpected policy interactions.interactions_anon (SELECT)"])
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
  assert.deepEqual(result.problems.slice(0, 2), ["public.items is missing", "public.categories is missing"])
})

test("reports a required column the migration did not add", () => {
  const result = auditSchema({
    ...GOOD,
    columns: COLUMNS.filter((column) => column.columnname !== "category"),
  })

  assert.deepEqual(result.problems, ["public.items has no column category"])
})

test("notes a leftover overview column instead of failing on it", () => {
  const result = auditSchema({
    ...GOOD,
    columns: [...COLUMNS, { tablename: "items", columnname: "overview" }],
  })

  assert.equal(result.ok, true)
  assert.deepEqual(result.notes, [
    "public.items.overview still exists: the rename to description did not run",
  ])
})
