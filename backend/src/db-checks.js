// Pure schema audit: no network, no database. It takes plain rows gathered by
// check-db.js and reports what the migrations promise but the project lacks.
//
// Row shapes (kept as strings so the function stays easy to test):
//   tables:   { tablename, rowsecurity }
//   policies: { tablename, policyname, cmd, roles, qual, with_check }
//   columns:  { tablename, columnname }

// Every table the migrations create. items/interactions belong to the film
// demo; users/categories/listings are ShareMatch.
export const TABLE_SPECS = {
  items: {
    columns: ["id", "title", "year", "description", "category", "image_url", "created_at"],
    select: { roles: ["anon", "authenticated"], qual: "public" },
    ownerColumn: null,
  },
  categories: {
    columns: ["id", "name"],
    select: { roles: ["anon", "authenticated"], qual: "public" },
    ownerColumn: null,
  },
  interactions: {
    columns: ["user_id", "item_id", "value", "updated_at"],
    select: { roles: ["authenticated"], qual: "own" },
    ownerColumn: "user_id",
  },
  users: {
    columns: ["id", "email", "name", "city", "rating"],
    // Profiles are readable by any signed-in user, but only the owner writes.
    select: { roles: ["authenticated"], qual: "public" },
    ownerColumn: "id",
  },
  listings: {
    columns: [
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
    ],
    select: { roles: ["anon", "authenticated"], qual: "public" },
    ownerColumn: "owner_id",
  },
  user_history: {
    columns: ["id", "user_id", "listing_id", "action", "created_at"],
    select: { roles: ["authenticated"], qual: "own" },
    ownerColumn: "user_id",
    // History is written once and never edited.
    writeCommands: ["INSERT"],
  },
  reservations: {
    columns: ["id", "listing_id", "requester_id", "start_date", "end_date", "price", "status"],
    select: { roles: ["authenticated"], qual: "own" },
    // Requester owns the row; the listing owner is covered by the same policy.
    // Confirm and cancel are updates, rows are never deleted.
    ownerColumn: "requester_id",
    writeCommands: ["INSERT", "UPDATE"],
  },
};

export const REQUIRED_TABLES = Object.keys(TABLE_SPECS);

// SELECT for everyone, plus INSERT/UPDATE/DELETE for the owner when the table
// has one. Read-only tables get no write policies at all.
export const EXPECTED_POLICIES = Object.fromEntries(
  Object.entries(TABLE_SPECS).map(([name, spec]) => [
    name,
    [
      { cmd: "SELECT", roles: spec.select.roles },
      ...(spec.ownerColumn
        ? (spec.writeCommands ?? ["INSERT", "UPDATE", "DELETE"]).map((cmd) => ({
            cmd,
            roles: ["authenticated"],
          }))
        : []),
    ],
  ]),
);

function roleList(roles) {
  return String(roles ?? "")
    .split(",")
    .map((role) => role.trim())
    .filter(Boolean)
    .sort();
}

function sameRoles(actual, expected) {
  const a = roleList(actual);
  const b = [...expected].sort();
  return a.length === b.length && a.every((role, index) => role === b[index]);
}

function normalize(sql) {
  return String(sql ?? "").toLowerCase().replace(/\s+/g, "");
}

function isPublicRead(qual) {
  return normalize(qual) === "true";
}

// Ownership must be checked by the policy, not by the caller. Comparing the
// exact text would be brittle (Postgres rewrites expressions), so we require
// the three things an ownership check needs.
function isOwnRow(sql, column) {
  const text = normalize(sql);
  return text.includes("auth.uid()") && text.includes(column) && text.includes("=");
}

// Returns a problem string, or null when the policy is acceptable.
function policyProblem(table, policy) {
  const spec = TABLE_SPECS[table];

  if (policy.cmd === "SELECT") {
    if (spec.select.qual === "public") {
      return isPublicRead(policy.qual) ? null : `${table} read policy is not public`;
    }
    return isOwnRow(policy.qual, spec.ownerColumn)
      ? null
      : `SELECT policy on ${table} does not restrict rows to their owner`;
  }

  if (!spec.ownerColumn) return `${policy.cmd} policy on ${table} should not exist`;

  if (policy.cmd !== "INSERT" && !isOwnRow(policy.qual, spec.ownerColumn)) {
    return `${policy.cmd} policy on ${table} does not restrict rows to their owner`;
  }
  if (policy.cmd !== "DELETE" && !isOwnRow(policy.with_check, spec.ownerColumn)) {
    return `${policy.cmd} policy on ${table} does not check ownership of new rows`;
  }
  return null;
}

export function auditSchema({ tables = [], policies = [], columns = [] } = {}) {
  const problems = [];
  const notes = [];

  for (const [name, spec] of Object.entries(TABLE_SPECS)) {
    const table = tables.find((row) => row.tablename === name);
    if (!table) {
      problems.push(`public.${name} is missing`);
      continue;
    }
    if (!table.rowsecurity) problems.push(`RLS is disabled on public.${name}`);

    const present = new Set(
      columns.filter((row) => row.tablename === name).map((row) => row.columnname),
    );
    for (const column of spec.columns) {
      if (!present.has(column)) problems.push(`public.${name} has no column ${column}`);
    }
  }

  if (columns.some((row) => row.tablename === "items" && row.columnname === "overview")) {
    notes.push("public.items.overview still exists: the rename to description did not run");
  }

  for (const [name, expected] of Object.entries(EXPECTED_POLICIES)) {
    const actual = policies.filter((row) => row.tablename === name);
    for (const want of expected) {
      const match = actual.find((row) => row.cmd === want.cmd && sameRoles(row.roles, want.roles));
      if (!match) {
        problems.push(`public.${name} has no ${want.cmd} policy for ${want.roles.join(", ")}`);
        continue;
      }
      const problem = policyProblem(name, match);
      if (problem) problems.push(problem);
    }
  }

  for (const row of policies) {
    if (!Object.hasOwn(TABLE_SPECS, row.tablename)) {
      notes.push(`policy ${row.tablename}.${row.policyname} is not described by this script`);
      continue;
    }
    const known = EXPECTED_POLICIES[row.tablename].some(
      (want) => want.cmd === row.cmd && sameRoles(row.roles, want.roles),
    );
    if (!known) {
      problems.push(`unexpected policy ${row.tablename}.${row.policyname} (${row.cmd})`);
    }
  }

  return { ok: problems.length === 0, problems, notes };
}
