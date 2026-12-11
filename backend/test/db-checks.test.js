import assert from "node:assert/strict"
import test from "node:test"

import { auditSchema } from "../src/db-checks.js"

const OWN = "(select auth.uid()) = user_id"

const TABLES = [
  { tablename: "interactions", rowsecurity: true },
  { tablename: "items", rowsecurity: true },
]

const POLICIES = [
  {
    tablename: "interactions",
    policyname: "interactions_own_delete",
    cmd: "DELETE",
    roles: "authenticated",
    qual: OWN,
    with_check: null,
  },
  {
    tablename: "interactions",
    policyname: "interactions_own_insert",
    cmd: "INSERT",
    roles: "authenticated",
    qual: null,
    with_check: OWN,
  },
  {
    tablename: "interactions",
    policyname: "interactions_own_read",
    cmd: "SELECT",
    roles: "authenticated",
    qual: OWN,
    with_check: null,
  },
  {
    tablename: "interactions",
    policyname: "interactions_own_update",
    cmd: "UPDATE",
    roles: "authenticated",
    qual: OWN,
    with_check: OWN,
  },
  {
    tablename: "items",
    policyname: "items_public_read",
    cmd: "SELECT",
    roles: "anon,authenticated",
    qual: "true",
    with_check: null,
  },
]

const COLUMNS = [
  { tablename: "interactions", columnname: "user_id" },
  { tablename: "interactions", columnname: "item_id" },
  { tablename: "interactions", columnname: "value" },
  { tablename: "interactions", columnname: "updated_at" },
  { tablename: "items", columnname: "id" },
  { tablename: "items", columnname: "title" },
  { tablename: "items", columnname: "year" },
  { tablename: "items", columnname: "description" },
  { tablename: "items", columnname: "category" },
  { tablename: "items", columnname: "image_url" },
  { tablename: "items", columnname: "created_at" },
]

const GOOD = { tables: TABLES, policies: POLICIES, columns: COLUMNS }

test("accepts the schema the migrations create", () => {
  const result = auditSchema(GOOD)

  assert.equal(result.ok, true)
  assert.deepEqual(result.problems, [])
})

test("ignores row, policy and role order", () => {
  const result = auditSchema({
    tables: [...TABLES].reverse(),
    policies: [
      { ...POLICIES.find((policy) => policy.tablename === "items"), roles: "authenticated,anon" },
      ...POLICIES.filter((policy) => policy.tablename === "interactions"),
    ],
    columns: COLUMNS,
  })

  assert.equal(result.ok, true)
})

test("reports a missing table and its policies", () => {
  const result = auditSchema({
    tables: TABLES.filter((table) => table.tablename === "items"),
    policies: POLICIES.filter((policy) => policy.tablename === "items"),
  })

  assert.equal(result.ok, false)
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
  const result = auditSchema({
    ...GOOD,
    policies: POLICIES.map((policy) =>
      policy.policyname === "items_public_read" ? { ...policy, roles: "authenticated" } : policy,
    ),
  })

  assert.deepEqual(result.problems, [
    "public.items has no SELECT policy for anon, authenticated",
    "unexpected policy items.items_public_read (SELECT)",
  ])
})

test("reports a missing delete policy", () => {
  const result = auditSchema({ ...GOOD, policies: POLICIES.filter((policy) => policy.cmd !== "DELETE") })

  assert.deepEqual(result.problems, ["public.interactions has no DELETE policy for authenticated"])
})

test("rejects a read policy that exposes every user's ratings", () => {
  const result = auditSchema({
    ...GOOD,
    policies: POLICIES.map((policy) =>
      policy.policyname === "interactions_own_read" ? { ...policy, qual: "true" } : policy,
    ),
  })

  assert.deepEqual(result.problems, [
    "SELECT policy on interactions does not restrict rows to their owner",
  ])
})

test("rejects an insert policy without an ownership check", () => {
  const result = auditSchema({
    ...GOOD,
    policies: POLICIES.map((policy) =>
      policy.policyname === "interactions_own_insert" ? { ...policy, with_check: null } : policy,
    ),
  })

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
  assert.deepEqual(result.problems.slice(0, 2), ["public.items is missing", "public.interactions is missing"])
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
