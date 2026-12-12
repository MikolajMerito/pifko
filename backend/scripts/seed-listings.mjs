// Seeds ShareMatch sample data: three owners (real auth users, because
// listings.owner_id references them), their profiles, and 16 listings.
//
// Safe to run again: existing users are reused and listings whose title already
// exists for that owner are skipped.
//
//   npm --prefix backend run seed:listings

const SUPABASE_URL = process.env.SUPABASE_URL
const SECRET = process.env.SUPABASE_SECRET_KEY
const PASSWORD = "haslo1234"

if (!SUPABASE_URL || !SECRET) {
  console.error("SUPABASE_URL and SUPABASE_SECRET_KEY are required in backend/.env")
  process.exit(2)
}

const OWNERS = [
  { email: "anna@example.com", name: "Anna", city: "Gdańsk" },
  { email: "piotr@example.com", name: "Piotr", city: "Sopot" },
  { email: "karolina@example.com", name: "Karolina", city: "Gdynia" },
]

// owner is the email above; category must exist in public.categories.
const LISTINGS = [
  { owner: "anna@example.com", category: "Narzędzia", type: "item", title: "Wiertarka udarowa", description: "Mocna wiertarka do betonu i drewna z walizką i wiertłami. Nadaje się do wiercenia otworów pod półki i montażu.", price: 25, price_unit: "day", city: "Gdańsk" },
  { owner: "anna@example.com", category: "Narzędzia", type: "item", title: "Myjka ciśnieniowa", description: "Myjka do czyszczenia tarasu, elewacji i kostki brukowej. W zestawie dysze i wąż, idealna na wiosenne porządki.", price: 40, price_unit: "day", city: "Gdańsk" },
  { owner: "anna@example.com", category: "Narzędzia", type: "item", title: "Drabina aluminiowa 3 m", description: "Lekka, składana drabina do prac w domu i ogrodzie. Stabilna, z antypoślizgowymi stopniami.", price: 15, price_unit: "day", city: "Gdańsk" },
  { owner: "piotr@example.com", category: "Elektronika", type: "item", title: "Projektor HD", description: "Projektor do kina domowego i prezentacji z HDMI. Jasny obraz także przy lekkim oświetleniu, w zestawie pilot.", price: 60, price_unit: "day", city: "Sopot" },
  { owner: "piotr@example.com", category: "Elektronika", type: "item", title: "Ekran projekcyjny 100 cali", description: "Składany ekran na statywie do projektora. Dobry do filmów, slajdów i spotkań w ogrodzie.", price: 25, price_unit: "day", city: "Sopot" },
  { owner: "piotr@example.com", category: "Imprezy", type: "item", title: "Nagłośnienie na imprezę", description: "Zestaw dwóch kolumn z mikserem i mikrofonem. Sprawdza się na urodzinach, weselach i karaoke.", price: 150, price_unit: "day", city: "Gdańsk" },
  { owner: "karolina@example.com", category: "Kemping", type: "item", title: "Namiot 4-osobowy", description: "Namiot z przedsionkiem i moskitierą, szybki w rozkładaniu. Suchy i sprawdzony na kilku wyjazdach.", price: 35, price_unit: "day", city: "Gdynia" },
  { owner: "karolina@example.com", category: "Kemping", type: "item", title: "Zestaw kempingowy", description: "Dwa śpiwory, karimaty, kuchenka gazowa i naczynia. Wszystko spakowane w jedną torbę.", price: 30, price_unit: "day", city: "Gdynia" },
  { owner: "anna@example.com", category: "Sport", type: "item", title: "Zestaw do badmintona", description: "Dwie rakiety, lotki i siatka na stojakach. Dobry na plażę, ogród lub halę sportową.", price: 10, price_unit: "day", city: "Gdańsk" },
  { owner: "piotr@example.com", category: "Transport", type: "item", title: "Przyczepka bagażowa", description: "Przyczepka na hak o ładowności 500 kg z plandeką. Pomocna przy przeprowadzce i większych zakupach.", price: 70, price_unit: "day", city: "Sopot" },
  { owner: "anna@example.com", category: "Usługi", type: "service", title: "Montaż mebli", description: "Złożę szafy, komody, łóżka i meble kuchenne z własnymi narzędziami. Przyjadę z poziomicą i śrubami.", price: 80, price_unit: "hour", city: "Gdańsk" },
  { owner: "anna@example.com", category: "Usługi", type: "service", title: "Pomoc przy przeprowadzce", description: "Pomogę spakować, wynieść i załadować rzeczy. Doświadczenie z ciężkimi meblami i schodami.", price: 50, price_unit: "hour", city: "Gdańsk" },
  { owner: "piotr@example.com", category: "Usługi", type: "service", title: "Naprawa roweru", description: "Wymiana dętki, regulacja hamulców, serwis napędu i ogólny przegląd. Odbiór na miejscu lub w warsztacie.", price: 60, price_unit: "fixed", city: "Sopot" },
  { owner: "piotr@example.com", category: "Usługi", type: "service", title: "Prace w ogrodzie", description: "Koszenie trawy, przycinanie żywopłotu, grabienie i porządki po zimie. Własny sprzęt i worki.", price: 45, price_unit: "hour", city: "Sopot" },
  { owner: "karolina@example.com", category: "Usługi", type: "service", title: "Konfiguracja komputera", description: "Instalacja systemu, sterowników i programów, przeniesienie danych. Pomogę też z drukarką i Wi-Fi.", price: 100, price_unit: "fixed", city: "Gdynia" },
  { owner: "karolina@example.com", category: "Usługi", type: "service", title: "Sprzątanie tarasu", description: "Doczyszczę taras, balkon i kostkę brukową myjką ciśnieniową. Usunę mchy, plamy i zabrudzenia.", price: 120, price_unit: "fixed", city: "Gdynia" },
]

async function call(path, { method = "GET", body, prefer } = {}) {
  const response = await fetch(`${SUPABASE_URL}${path}`, {
    method,
    headers: {
      apikey: SECRET,
      authorization: `Bearer ${SECRET}`,
      "content-type": "application/json",
      ...(prefer ? { prefer } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  const text = await response.text()
  try {
    return { status: response.status, json: JSON.parse(text) }
  } catch {
    return { status: response.status, json: { raw: text } }
  }
}

async function ownerId({ email, name, city }) {
  // Admin API creates a confirmed user; 422 just means it already exists.
  await call("/auth/v1/admin/users", {
    method: "POST",
    body: { email, password: PASSWORD, email_confirm: true, user_metadata: { name } },
  })

  const login = await call("/auth/v1/token?grant_type=password", {
    method: "POST",
    body: { email, password: PASSWORD },
  })
  const id = login.json?.user?.id
  if (!id) throw new Error(`Could not sign in as ${email}`)

  const profile = await call("/rest/v1/users", {
    method: "POST",
    body: { id, email, name, city },
    prefer: "resolution=merge-duplicates,return=minimal",
  })
  if (profile.status >= 400) throw new Error(`Profile for ${email}: ${JSON.stringify(profile.json)}`)

  return id
}

const categories = await call("/rest/v1/categories?select=id,name")
const categoryId = new Map((categories.json ?? []).map((row) => [row.name, row.id]))

const owners = new Map()
for (const owner of OWNERS) {
  owners.set(owner.email, await ownerId(owner))
}
console.log(`owners ready: ${OWNERS.map((owner) => owner.email).join(", ")}`)

let inserted = 0
for (const listing of LISTINGS) {
  const owner = owners.get(listing.owner)
  const category = categoryId.get(listing.category)
  if (!category) throw new Error(`Unknown category ${listing.category}`)

  const existing = await call(
    `/rest/v1/listings?select=id&owner_id=eq.${owner}&title=eq.${encodeURIComponent(listing.title)}`,
  )
  if (existing.json?.length > 0) continue

  const result = await call("/rest/v1/listings", {
    method: "POST",
    body: {
      owner_id: owner,
      category_id: category,
      type: listing.type,
      title: listing.title,
      description: listing.description,
      price: listing.price,
      price_unit: listing.price_unit,
      city: listing.city,
    },
    prefer: "return=minimal",
  })
  if (result.status >= 400) throw new Error(`${listing.title}: ${JSON.stringify(result.json)}`)
  inserted += 1
}

console.log(`inserted ${inserted} new listings (${LISTINGS.length} in the seed)`)
