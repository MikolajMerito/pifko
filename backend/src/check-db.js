import { Client } from "pg"

import { auditSchema, REQUIRED_TABLES } from "./db-checks.js"

const url = process.env.SUPABASE_DB_URL

if (!url) {
  console.error("SUPABASE_DB_URL is missing. Add it to backend/.env:")
  console.error(
    "  Supabase Dashboard -> Project Settings -> Database -> Connection string -> Session pooler",
  )
  process.exit(2)
}

const TABLES_SQL = `
  select tablename, rowsecurity
  from pg_tables
  where schemaname = 'public'
  order by tablename
`

const POLICIES_SQL = `
  select tablename, policyname, cmd, array_to_string(roles, ',') as roles
  from pg_policies
  where schemaname = 'public'
  order by tablename, policyname
`

const COLUMNS_SQL = `
  select table_name as tablename, column_name as columnname
  from information_schema.columns
  where table_schema = 'public'
  order by table_name, ordinal_position
`

const client = new Client({ connectionString: url, ssl: { rejectUnauthorized: false } })

try {
  await client.connect()
  const tables = (await client.query(TABLES_SQL)).rows
  const policies = (await client.query(POLICIES_SQL)).rows
  const columns = (await client.query(COLUMNS_SQL)).rows

  const counts = {}
  for (const name of REQUIRED_TABLES) {
    if (!tables.some((row) => row.tablename === name)) continue
    const result = await client.query(`select count(*)::int as rows from public."${name}"`)
    counts[name] = result.rows[0].rows
  }

  const { ok, problems, notes } = auditSchema({ tables, policies, columns })

  for (const name of REQUIRED_TABLES) {
    const table = tables.find((row) => row.tablename === name)
    if (!table) {
      console.log(`${name}: missing`)
      continue
    }
    const rows = counts[name] === undefined ? "?" : counts[name]
    console.log(`${name}: ${rows} rows, rowsecurity=${table.rowsecurity}`)
  }
  console.log(`policies: ${policies.length}`)

  for (const note of notes) console.log(`note: ${note}`)
  for (const problem of problems) console.error(`problem: ${problem}`)

  if (!ok) {
    console.error(`\n${problems.length} problem(s): live schema does not match supabase/migrations`)
    process.exitCode = 1
  } else {
    console.log("\nOK: live schema matches supabase/migrations")
  }
} catch (error) {
  console.error(`Could not check the database: ${error.message}`)
  process.exitCode = 1
} finally {
  await client.end().catch(() => {})
}
