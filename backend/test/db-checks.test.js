import assert from "node:assert/strict"
import test from "node:test"

import { auditSchema } from "../src/db-checks.js"

const TABLES = [
  { tablename: "interactions", rowsecurity: true },
  { tablename: "items", rowsecurity: true },
]

const POLICIES = [
  { tablename: "interactions", policyname: "interactions_own_delete", cmd: "DELETE", roles: "authenticated" },
  { tablename: "interactions", policyname: "interactions_own_insert", cmd: "INSERT", roles: "authenticated" },
  { tablename: "interactions", policyname: "interactions_own_read", cmd: "SELECT", roles: "authenticated" },
  { tablename: "interactions", policyname: "interactions_own_update", cmd: "UPDATE", roles: "authenticated" },
  { tablename: "items", policyname: "items_public_read", cmd: "SELECT", roles: "anon,authenticated" },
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

test("accepts the schema the migrations create", () => {
  const result = auditSchema({ tables: TABLES, policies: POLICIES, columns: COLUMNS })
  assert.equal(result.ok, true)
  assert.deepEqual(result.problems, [])
})

test("ignores row and policy order and role order", () => {
  const result = auditSchema({
    tables: [...TABLES].reverse(),
    policies: [
      { tablename: "items", policyname: "items_public_read", cmd: "SELECT", roles: "authenticated,anon" },
      ...POLICIES.filter((policy) => policy.tablename === "interactions"),
    ],
  })
  assert.equal(result.ok, true)
})

test("reports a missing table once", () => {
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
    tables: TABLES.map((table) => (table.tablename === "items" ? { ...table, rowsecurity: false } : table)),
    policies: POLICIES,
  })
  assert.equal(result.ok, false)
  assert.deepEqual(result.problems, ["RLS is disabled on public.items"])
})

test("reports a policy granted to the wrong role", () => {
  const result = auditSchema({
    tables: TABLES,
    policies: POLICIES.map((policy) =>
      policy.policyname === "items_public_read" ? { ...policy, roles: "authenticated" } : policy,
    ),
  })
  assert.equal(result.ok, false)
  assert.deepEqual(result.problems, ["public.items has no SELECT policy for anon, authenticated"])
})

test("reports an update policy without its delete policy as incomplete", () => {
  const result = auditSchema({
    tables: TABLES,
    policies: POLICIES.filter((policy) => policy.cmd !== "DELETE"),
  })
  assert.equal(result.ok, false)
  assert.deepEqual(result.problems, ["public.interactions has no DELETE policy for authenticated"])
})

test("mentions policies it does not know about without failing", () => {
  const result = auditSchema({
    tables: TABLES,
    policies: [...POLICIES, { tablename: "notes", policyname: "notes_read", cmd: "SELECT", roles: "anon" }],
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
    tables: TABLES,
    policies: POLICIES,
    columns: COLUMNS.filter((column) => column.columnname !== "category"),
  })

  assert.equal(result.ok, false)
  assert.deepEqual(result.problems, ["public.items has no column category"])
})

test("notes a leftover overview column instead of failing on it", () => {
  const result = auditSchema({
    tables: TABLES,
    policies: POLICIES,
    columns: [...COLUMNS, { tablename: "items", columnname: "overview" }],
  })

  assert.equal(result.ok, true)
  assert.deepEqual(result.notes, [
    "public.items.overview still exists: the rename to description did not run",
  ])
})
