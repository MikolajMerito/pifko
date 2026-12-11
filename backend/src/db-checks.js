// Pure schema audit: no network, no database. It takes plain rows gathered by
// check-db.js and reports what the migrations promise but the project lacks.
//
// Row shapes (kept as strings so the function stays easy to test):
//   tables:   { tablename, rowsecurity }
//   policies: { tablename, policyname, cmd, roles }   // roles: "anon,authenticated"
//   columns:  { tablename, columnname }

export const REQUIRED_TABLES = ["items", "interactions"];

export const EXPECTED_COLUMNS = {
  items: ["id", "title", "year", "description", "category"],
  interactions: ["user_id", "item_id", "value"],
};

export const EXPECTED_POLICIES = {
  items: [{ cmd: "SELECT", roles: ["anon", "authenticated"] }],
  interactions: [
    { cmd: "SELECT", roles: ["authenticated"] },
    { cmd: "INSERT", roles: ["authenticated"] },
    { cmd: "UPDATE", roles: ["authenticated"] },
    { cmd: "DELETE", roles: ["authenticated"] },
  ],
};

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

export function auditSchema({ tables = [], policies = [], columns = [] } = {}) {
  const problems = [];
  const notes = [];

  for (const name of REQUIRED_TABLES) {
    const table = tables.find((row) => row.tablename === name);
    if (!table) {
      problems.push(`public.${name} is missing`);
    } else if (!table.rowsecurity) {
      problems.push(`RLS is disabled on public.${name}`);
    }
  }

  for (const [name, expected] of Object.entries(EXPECTED_COLUMNS)) {
    const present = new Set(
      columns.filter((row) => row.tablename === name).map((row) => row.columnname),
    );
    if (present.size === 0) continue; // table is already reported as missing
    for (const column of expected) {
      if (!present.has(column)) problems.push(`public.${name} has no column ${column}`);
    }
  }

  if (columns.some((row) => row.tablename === "items" && row.columnname === "overview")) {
    notes.push("public.items.overview still exists: the rename to description did not run");
  }

  for (const [name, expected] of Object.entries(EXPECTED_POLICIES)) {
    const actual = policies.filter((row) => row.tablename === name);
    for (const want of expected) {
      const found = actual.some((row) => row.cmd === want.cmd && sameRoles(row.roles, want.roles));
      if (!found) {
        problems.push(`public.${name} has no ${want.cmd} policy for ${want.roles.join(", ")}`);
      }
    }
  }

  for (const row of policies) {
    if (!Object.hasOwn(EXPECTED_POLICIES, row.tablename)) {
      notes.push(`policy ${row.tablename}.${row.policyname} is not described by this script`);
    }
  }

  return { ok: problems.length === 0, problems, notes };
}
