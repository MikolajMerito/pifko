// Live smoke test: creates (or reuses) a test account, signs in, asks the API
// for recommendations, likes three films, and asks again.
//
// Reads backend/.env itself. It never prints the secret key or the access token.
// Run it with the API already listening: npm --prefix backend run dev
//
//   npm --prefix backend run smoke
//
// It writes test data on purpose: one auth user and three interactions rows.

const SUPABASE_URL = process.env.SUPABASE_URL
const SECRET = process.env.SUPABASE_SECRET_KEY
const API = process.env.SMOKE_API_URL ?? "http://localhost:3000"
const EMAIL = process.env.SMOKE_EMAIL ?? "smoke.test@example.com"
const PASSWORD = process.env.SMOKE_PASSWORD ?? "haslo1234"
const LIKED_IDS = [1, 2, 3]

if (!SUPABASE_URL || !SECRET) {
  console.error("SUPABASE_URL and SUPABASE_SECRET_KEY are required in backend/.env")
  process.exit(2)
}

async function call(path, { method = "GET", token = SECRET, body } = {}) {
  const response = await fetch(`${SUPABASE_URL}${path}`, {
    method,
    headers: {
      apikey: SECRET,
      authorization: `Bearer ${token}`,
      "content-type": "application/json",
      ...(method === "POST" ? { prefer: "resolution=merge-duplicates,return=minimal" } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  })

  const text = await response.text()
  let json = null
  try {
    json = JSON.parse(text)
  } catch {
    json = { raw: text }
  }
  return { status: response.status, json }
}

async function api(path, token) {
  const response = await fetch(`${API}${path}`, {
    headers: { authorization: `Bearer ${token}` },
  })
  return { status: response.status, json: await response.json() }
}

// Admin API, so the test account is confirmed and can sign in immediately.
const created = await call("/auth/v1/admin/users", {
  method: "POST",
  body: { email: EMAIL, password: PASSWORD, email_confirm: true },
})
if (created.status >= 400 && created.status !== 422) {
  console.error(`Could not create the test user: ${created.status}`, created.json)
  process.exit(1)
}

const login = await call("/auth/v1/token?grant_type=password", {
  method: "POST",
  body: { email: EMAIL, password: PASSWORD },
})
const token = login.json?.access_token
const userId = login.json?.user?.id
if (!token || !userId) {
  console.error(`Sign-in failed: ${login.status}`, login.json)
  process.exit(1)
}
console.log(`signed in as ${EMAIL}`)

const cold = await api("/recommendations", token)
console.log(`\nno likes yet: source=${cold.json.source}, status=${cold.status}`)
console.log(cold.json.items?.slice(0, 5).map((item) => `${item.id} ${item.title}`).join("\n"))

for (const itemId of LIKED_IDS) {
  const rated = await call("/rest/v1/interactions", {
    method: "POST",
    token,
    body: { user_id: userId, item_id: itemId, value: 1 },
  })
  if (rated.status >= 400) {
    console.error(`\nRating item ${itemId} failed (RLS?): ${rated.status}`, rated.json)
    process.exit(1)
  }
}
console.log(`\nrated items ${LIKED_IDS.join(", ")} as liked`)

const warm = await api("/recommendations", token)
console.log(`\nafter liking: source=${warm.json.source}, status=${warm.status}`)
console.log(
  warm.json.items
    ?.slice(0, 5)
    .map((item) => `${item.id} ${item.title} (${item.category}, ${item.score?.toFixed(3)})`)
    .join("\n"),
)
