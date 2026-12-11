# System rekomendacji: React Native + Express + Supabase + Qdrant

Dec 11, 2026 · @Mikolaj

## W skrócie

Najprostsza rekomendacja w tej aplikacji to filtrowanie oparte na treści (content-based). Opis każdego elementu zamieniamy na wektor, a polubienia użytkownika podajemy do Recommendation API w Qdrant jako przykłady pozytywne i negatywne. Qdrant zwraca elementy bliskie temu, co użytkownik lubi, i dalekie od tego, czego nie lubi.

| Element stacku | Rola w rekomendacjach | Co konkretnie robi |
| --- | --- | --- |
| [Qdrant](https://qdrant.tech/documentation/search/explore/) | Silnik podobieństwa | Trzyma wektory elementów; liczy rekomendacje z polubień (`recommend`), „podobne” i wyszukiwanie semantyczne |
| [Supabase](https://supabase.com/docs/guides/api/api-keys) | Źródło prawdy i logowanie | Tabele elementów i ocen w Postgresie, logowanie (Auth), zabezpieczenia RLS |
| Express.js | Logika rekomendacji | Łączy Supabase z Qdrant, trzyma sekretne klucze, obsługuje zimny start |
| React Native ([Expo](https://docs.expo.dev/get-started/start-developing/)) | Interfejs i zbieranie sygnałów | Przyciski Lubię / Nie lubię, ekrany „Dla Ciebie” i „Podobne” |

Wektory może liczyć sam Qdrant: [Cloud Inference](https://qdrant.tech/cloud-inference/) ma darmowy model all-MiniLM-L6-v2 (384 wymiary), dostępny także na darmowym klastrze. Backend nie musi więc uruchamiać własnego modelu AI. Cały stack mieści się w darmowych planach Supabase, Qdrant Cloud i Expo.

## Research: co z tego stacku służy do rekomendacji

Rekomendacje liczą dwa elementy: Qdrant (podobieństwo wektorów) i Supabase (kto co ocenił). Express i React Native same nie rekomendują, ale bez nich nie ma gdzie uruchomić logiki ani skąd zebrać polubień.

### Qdrant

- [Recommendation API](https://qdrant.tech/documentation/search/explore/) działa przez Query API (`query.recommend`). Przyjmuje listy `positive` i `negative`; przykładem może być ID punktu albo surowy wektor, także oba naraz.
- Są trzy strategie. `average_vector` jest domyślna i potrzebuje co najmniej jednego pozytywu; `best_score` i `sum_scores` działają też na samych negatywach.
- Rekomendacje łączą się z filtrem po payloadzie, np. „tylko kategoria Sci-Fi”.
- [Collaborative filtering bez trenowania modelu](https://qdrant.tech/documentation/tutorials-search-engineering/collaborative-filtering/): użytkownik to wektor rzadki (sparse) swoich ocen. Tutorial używa MovieLens Small: ok. 100 tys. ocen, 9,7 tys. filmów, 610 użytkowników.
- [Cloud Inference](https://qdrant.tech/documentation/embeddings/qdrant-cloud-inference/): zamiast wektora wysyłamy `{ text, model }`, przy zapisie i przy zapytaniu. Jest włączone domyślnie w klastrach utworzonych po 7 lipca 2025.
- [Darmowy klaster](https://qdrant.tech/documentation/cloud/create-cluster/): 1 węzeł, 0,5 vCPU, 1 GB RAM, 4 GB dysku, bez karty. Nieużywany jest wstrzymywany po tygodniu, a usuwany po 4 tygodniach.
- [Web UI](https://qdrant.tech/documentation/web-ui/) (`/dashboard`) ma konsolę zapytań i zakładkę Visualize z rzutem wektorów na 2D. To gotowy element pokazu.

### Supabase

- Przechowuje dane, z których powstaje rekomendacja: elementy, użytkowników (Auth) i oceny. Dzięki RLS aplikacja może pisać do bazy bezpośrednio.
- [Klucze API](https://supabase.com/docs/guides/api/api-keys): publishable (`sb_publishable_…`) idzie do aplikacji, secret (`sb_secret_…`) tylko do Express. Stare klucze `anon` i `service_role` są wycofywane.
- [pgvector](https://supabase.com/docs/guides/database/extensions/pgvector) też liczy podobieństwo (operator `<=>`, indeks HNSW). Nie ma jednak gotowego API z przykładami pozytywnymi i negatywnymi.
- [Plan Free](https://supabase.com/pricing): 2 aktywne projekty, 500 MB bazy, 50 000 aktywnych użytkowników miesięcznie. Projekt bez aktywności jest wstrzymywany po tygodniu.

### Express.js

- Warstwa pośrednia: sprawdza token użytkownika, czyta jego oceny z Supabase, pyta Qdrant i zwraca listę. Sekretne klucze nie trafiają na telefon.
- Tu są reguły: zimny start (popularne), pomijanie już ocenionych, filtr kategorii.

### React Native i Expo Go

- Zbiera sygnały (Lubię / Nie lubię) i pokazuje wyniki. Aplikację otwiera się w Expo Go, skanując kod QR z `npx expo start`.
- Sklepowe Expo Go obsługuje jedną wersję SDK naraz. [SDK 58](https://expo.dev/changelog/sdk-58) wyszło 15 października 2026, a Expo Go w sklepach miało wtedy jeszcze SDK 57.
- Od [września 2026](https://expo.dev/changelog/expo-go-57-login) Expo Go na iOS wymaga logowania na to samo konto Expo w aplikacji i w CLI (`npx expo login`). Na iPhonie Expo Go potrzebuje też [uprawnienia Local Network](https://docs.expo.dev/troubleshooting/development-server-connection/).

### Qdrant czy pgvector?

| Kryterium | Qdrant | Supabase pgvector |
| --- | --- | --- |
| Rekomendacje z polubień i odrzuceń | Gotowe (`recommend`, 3 strategie) | Własny SQL, np. średnia wektorów |
| Embeddingi | Cloud Inference, darmowe modele | Własny kod lub zewnętrzne API |
| Filtrowanie | Filtr po payloadzie | `WHERE` w SQL |
| Podgląd wektorów | Web UI z wizualizacją 2D | Brak wbudowanego |
| Dodatkowa usługa | Tak, osobny klaster | Nie, ta sama baza |

W tym projekcie Supabase zostaje bazą aplikacji, a całe podobieństwo liczy Qdrant. Taki podział ról jest czytelny na prezentacji.

## Minimum teorii

Na prezentację wystarczą cztery pojęcia: rodzaj rekomendacji, embedding, podobieństwo kosinusowe i zimny start.

| Podejście | Na czym się opiera | Mocna strona | Słaba strona |
| --- | --- | --- | --- |
| Content-based (nasze MVP) | Podobieństwo opisów elementów | Działa od pierwszego polubienia, łatwo je wytłumaczyć | Poleca „więcej tego samego” |
| Collaborative filtering | Podobieństwo gustów użytkowników | Odkrywa rzeczy spoza ulubionej kategorii | Potrzebuje wielu ocen od wielu osób |
| Hybrydowe | Połączenie obu | Najlepsze wyniki w praktyce | Więcej kodu i strojenia |

**Embedding** to lista liczb opisująca znaczenie tekstu. Model all-MiniLM-L6-v2 zamienia opis na 384 liczby, a teksty o podobnym znaczeniu dostają bliskie wektory.

**Podobieństwo kosinusowe** mierzy kąt między wektorami: 1 to ten sam kierunek, 0 brak związku, −1 kierunek przeciwny.

```latex
\cos(\mathbf{a}, \mathbf{b}) = \frac{\mathbf{a} \cdot \mathbf{b}}{\lVert \mathbf{a} \rVert \, \lVert \mathbf{b} \rVert}
```

**Rekomendacja z przykładów** (strategia `average_vector` w Qdrant) uśrednia wektory polubionych i odrzuconych elementów. Potem szuka najbliższych sąsiadów wektora zapytania q:

```latex
\mathbf{q} = \bar{\mathbf{p}} + (\bar{\mathbf{p}} - \bar{\mathbf{n}})
```

Tu p̄ to średnia polubionych, a n̄ średnia odrzuconych. Zapytanie przesuwa się od odrzuconych w stronę polubionych; bez odrzuceń jest po prostu średnią polubionych.

**Zimny start** (cold start): nowy użytkownik nie ma ocen, więc nie ma z czego liczyć. Pokazujemy mu wtedy najpopularniejsze elementy albo pytamy o ulubione kategorie.

**Sygnały** bywają jawne (Lubię / Nie lubię, gwiazdki) i niejawne (kliknięcie, czas oglądania). W MVP wystarczą jawne.

## Architektura aplikacji

Telefon rozmawia z dwiema usługami: z Supabase bezpośrednio (logowanie, oceny) i z Express (rekomendacje). Qdrant widzi tylko backend.

&#91;embedded content: architektura · 4 elementy, 5 kroków i synchronizacja\]

Sekretne klucze (Supabase secret, klucz API Qdrant) są wyłącznie w Express. Telefon ma tylko klucz publishable, a dostęp do danych ogranicza RLS.

## Krok 0–1: temat, dane i konta

Zacznijcie od tematu i 100–200 elementów z dobrymi opisami. Jakość opisów decyduje o jakości rekomendacji bardziej niż kod.

### Krok 0: temat i dane

1. Wybierzcie domenę: filmy, książki, przepisy, kursy albo wydarzenia.
2. Przygotujcie plik `items.csv` z kolumnami `title`, `description`, `category`, `image_url`. Opis to 2–4 zdania o treści elementu.
3. Celujcie w 100–200 elementów w 5–8 kategoriach. Przy takiej skali na demo widać, że rekomendacje trzymają się gustu.
4. Dobierzcie model do języka opisów. Teksty angielskie: `sentence-transformers/all-minilm-l6-v2`; polskie: `intfloat/multilingual-e5-small`. Oba dają 384 wymiary.

Przykładowe wiersze (tytuły wymyślone):

```csv
title,description,category,image_url
"Ostatnia stacja Orion","Załoga stacji kosmicznej traci łączność z Ziemią i musi zdecydować, komu ufa. Thriller o izolacji i sztucznej inteligencji.",Sci-Fi,
"Lato w Toskanii","Dwoje nieznajomych spotyka się na kursie gotowania we Włoszech. Lekka komedia romantyczna o drugich szansach.",Romans,
"Cisza w bibliotece","Detektyw bada zniknięcie rzadkiego rękopisu ze starej uczelni. Kameralny kryminał pełen zagadek.",Kryminał,
```

### Krok 1: konta (wszystkie darmowe)

| Usługa | Co założyć | Co zapisać |
| --- | --- | --- |
| [Supabase](https://supabase.com/docs/guides/platform/billing-on-supabase) | Konto → organizacja (plan Free) → projekt; region najbliżej Polski, np. Frankfurt | Project URL, publishable key, secret key, hasło bazy |
| [Qdrant Cloud](https://qdrant.tech/documentation/cloud/create-cluster/) | Konto → Clusters → Create → Free → dostawca i region | Cluster URL, klucz API |
| [Expo](https://expo.dev/changelog/expo-go-57-login) | Konto Expo; logowanie w Expo Go i przez `npx expo login` | — |
| Komputer | Node.js 22 LTS lub nowszy, Git, edytor kodu | — |

Wystarczy jeden wspólny projekt Supabase dla całego zespołu. Kolegów dodajcie do organizacji z rolą Developer: limit dwóch darmowych projektów liczy się dla każdego Ownera i Admina organizacji.

Klucz API Qdrant zapiszcie od razu po utworzeniu klastra; nowe klucze da się potem wygenerować w zakładce API Keys. W zakładce Inference klastra sprawdźcie, czy wybrany model ma oznaczenie Free.

### Pliki `.env`

Backend (`backend/.env`) — klucz secret omija RLS, więc nie może trafić do aplikacji ani do Gita:

```bash
SUPABASE_URL=https://<ref-projektu>.supabase.co
SUPABASE_SECRET_KEY=sb_secret_...
QDRANT_URL=https://<id-klastra>.<region>.cloud.qdrant.io:6333
QDRANT_API_KEY=...
PORT=3000
```

Aplikacja (`app/.env`) — Expo udostępnia w kodzie tylko zmienne z prefiksem `EXPO_PUBLIC_`:

```bash
EXPO_PUBLIC_SUPABASE_URL=https://<ref-projektu>.supabase.co
EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
EXPO_PUBLIC_API_URL=http://192.168.1.23:3000
```

W `EXPO_PUBLIC_API_URL` wpiszcie adres IP komputera w sieci lokalnej, nie `localhost`. Dla telefonu `localhost` oznacza sam telefon.

## Krok 2: Supabase — tabele, RLS i logowanie

Supabase trzyma dwie tabele: `items` (co polecamy) i `interactions` (kto co ocenił). Aplikacja zapisuje oceny bezpośrednio, a RLS pilnuje, żeby każdy widział i zmieniał tylko swoje.

1. Otwórzcie SQL Editor i uruchomcie skrypt:

```sql
-- elementy, które polecamy
create table public.items (
  id bigint generated always as identity primary key,
  title text not null,
  description text not null,
  category text not null,
  image_url text,
  created_at timestamptz not null default now()
);

-- oceny: 1 = lubię, -1 = nie lubię (jedna ocena na parę użytkownik-element)
create table public.interactions (
  user_id uuid not null references auth.users (id) on delete cascade,
  item_id bigint not null references public.items (id) on delete cascade,
  value smallint not null check (value in (-1, 1)),
  created_at timestamptz not null default now(),
  primary key (user_id, item_id)
);

alter table public.items enable row level security;
alter table public.interactions enable row level security;

-- katalog czyta każdy
create policy "items: odczyt" on public.items
  for select to anon, authenticated using (true);

-- oceny: tylko własne
create policy "interactions: odczyt własnych" on public.interactions
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "interactions: dodawanie własnych" on public.interactions
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "interactions: zmiana własnych" on public.interactions
  for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "interactions: usuwanie własnych" on public.interactions
  for delete to authenticated using ((select auth.uid()) = user_id);
```

2. Zaimportujcie dane: Table Editor → tabela `items` → Insert → [Import data from CSV](https://supabase.com/docs/guides/database/import-data) → `items.csv`. Kolumnę `id` Postgres nada sam.
3. Włączcie logowanie e-mailem bez potwierdzania: Authentication → Sign In / Providers → Email → wyłączcie Confirm email. Wbudowany serwer pocztowy wysyła tylko [2 maile na godzinę](https://supabase.com/docs/guides/auth/auth-smtp), więc przy potwierdzaniu rejestracje utkną.
4. Skopiujcie klucze z Project Settings → API Keys: publishable do `app/.env`, secret do `backend/.env`.

Identyfikatory elementów są liczbami (`bigint`), a Qdrant przyjmuje jako ID liczby całkowite bez znaku albo UUID. Dzięki temu punkt w Qdrant ma to samo ID co wiersz w Supabase i nie trzeba żadnej tabeli mapującej.

Test kroku: po kliknięciu „Lubię” w aplikacji w tabeli `interactions` pojawia się nowy wiersz. To dobry moment pokazu w Table Editorze.

## Krok 3: Qdrant — kolekcja, embeddingi, synchronizacja

Qdrant dostaje kopię katalogu: każdy element to punkt z wektorem opisu i payloadem (tytuł, kategoria). Robi to skrypt `npm run sync`, który można uruchamiać ponownie po każdej zmianie danych.

1. Załóżcie backend. Node 22 sam czyta plik `.env` (`--env-file`), więc pakiet dotenv nie jest potrzebny.

```bash
mkdir backend && cd backend
npm init -y
npm pkg set type=module
npm pkg set scripts.dev="node --watch --env-file=.env src/server.js"
npm pkg set scripts.sync="node --env-file=.env src/sync.js"
npm install express cors @supabase/supabase-js @qdrant/js-client-rest
```

2. Plik `src/clients.js` — wspólne połączenia:

```javascript
import { createClient } from '@supabase/supabase-js';
import { QdrantClient } from '@qdrant/js-client-rest';

// Klucz secret omija RLS, dlatego używamy go tylko na serwerze
export const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SECRET_KEY,
  { auth: { persistSession: false, autoRefreshToken: false } },
);

export const qdrant = new QdrantClient({
  url: process.env.QDRANT_URL,
  apiKey: process.env.QDRANT_API_KEY,
});

export const COLLECTION = 'items';
// Opisy po angielsku: all-minilm-l6-v2; po polsku: intfloat/multilingual-e5-small
export const MODEL = 'sentence-transformers/all-minilm-l6-v2'; // 384 wymiary
```

3. Plik `src/sync.js` — kolekcja, indeks i załadowanie danych:

```javascript
import { supabase, qdrant, COLLECTION, MODEL } from './clients.js';

// Kolekcja: 384 wymiary (tyle daje model), miara Cosine
const { exists } = await qdrant.collectionExists(COLLECTION);
if (!exists) {
  await qdrant.createCollection(COLLECTION, {
    vectors: { size: 384, distance: 'Cosine' },
  });
  // indeks pod filtr "tylko kategoria X"
  await qdrant.createPayloadIndex(COLLECTION, {
    field_name: 'category',
    field_schema: 'keyword',
  });
}

const { data: items, error } = await supabase
  .from('items')
  .select('id, title, description, category, image_url');
if (error) throw error;

// Zamiast wektora wysyłamy tekst i nazwę modelu: wektor liczy Qdrant Cloud Inference
const BATCH = 64;
for (let i = 0; i < items.length; i += BATCH) {
  await qdrant.upsert(COLLECTION, {
    wait: true,
    points: items.slice(i, i + BATCH).map((it) => ({
      id: it.id, // to samo ID co w Supabase
      vector: { text: `${it.title}. ${it.description}`, model: MODEL },
      payload: { title: it.title, category: it.category, image_url: it.image_url },
    })),
  });
}
console.log(`Zsynchronizowano ${items.length} elementów`);
```

4. Uruchomcie `npm run sync`, potem otwórzcie Web UI (przycisk Cluster UI w konsoli klastra). W Collections → `items` widać punkty z payloadem, a w Visualize ich rzut na 2D.

Upsert z tym samym ID nadpisuje punkt. Ponowny `sync` po edycji opisu po prostu aktualizuje wektor.

### Wariant B: Qdrant lokalnie, embeddingi w Express

Bez chmury Qdrant działa w Dockerze, ale wtedy nie ma Cloud Inference i wektory liczy backend.

```bash
docker run -p 6333:6333 -p 6334:6334 -v "$(pwd)/qdrant_storage:/qdrant/storage:z" qdrant/qdrant
```

Web UI jest wtedy pod `http://localhost:6333/dashboard`, a w `.env` wystarczy `QDRANT_URL=http://localhost:6333` bez klucza. Wektory liczy biblioteka [Transformers.js](https://huggingface.co/Xenova/all-MiniLM-L6-v2) (`npm install @huggingface/transformers`):

```javascript
// src/embed.js — model pobiera się przy pierwszym uruchomieniu
import { pipeline } from '@huggingface/transformers';

const extractor = await pipeline('feature-extraction', 'Xenova/all-MiniLM-L6-v2');

export async function embed(texts) {
  const output = await extractor(texts, { pooling: 'mean', normalize: true });
  return output.tolist(); // tablica wektorów po 384 liczby
}
```

W `sync.js` zamiast `{ text, model }` podajecie wtedy gotowy wektor z `embed()`, a w wyszukiwaniu `query: (await embed([text]))[0]`. Reszta kodu się nie zmienia.

## Krok 4: Express — API rekomendacji

Backend ma cztery endpointy, a cała „inteligencja” to jedno wywołanie `qdrant.query` w każdym z nich. Reszta to pobranie ocen z Supabase i zamiana wyników na JSON dla aplikacji.

| Endpoint | Ekran w aplikacji | Co robi w Qdrant |
| --- | --- | --- |
| `GET /health` | Test połączenia z telefonu | Nic |
| `GET /recommendations` | „Dla Ciebie” | `recommend`: polubione jako positive, odrzucone jako negative |
| `GET /items/:id/similar` | „Podobne” w szczegółach | Najbliżsi sąsiedzi punktu o danym ID |
| `GET /search?q=` | Wyszukiwarka | Zapytanie tekstem, wektor liczy Cloud Inference |

Plik `src/server.js`:

```javascript
import express from 'express';
import cors from 'cors';
import { supabase, qdrant, COLLECTION, MODEL } from './clients.js';

const app = express();
app.use(cors());
app.use(express.json());

// Kto pyta? Aplikacja wysyła token z Supabase Auth w nagłówku Authorization
async function requireUser(req, res, next) {
  const token = req.headers.authorization?.replace('Bearer ', '');
  if (!token) return res.status(401).json({ error: 'Brak tokenu' });
  const { data, error } = await supabase.auth.getUser(token);
  if (error || !data.user) return res.status(401).json({ error: 'Zły token' });
  res.locals.user = data.user;
  next();
}

// Punkt z Qdrant -> obiekt dla aplikacji
const toItem = (p) => ({ id: p.id, score: p.score, ...p.payload });

// Zimny start: najczęściej lubiane elementy, których użytkownik jeszcze nie ocenił
async function popularItems(excludeIds, limit = 10) {
  const { data: likes, error } = await supabase
    .from('interactions').select('item_id').eq('value', 1);
  if (error) throw error;
  const counts = new Map();
  for (const { item_id } of likes) counts.set(item_id, (counts.get(item_id) ?? 0) + 1);
  const ids = [...counts.entries()]
    .filter(([id]) => !excludeIds.includes(id))
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([id]) => id);
  if (ids.length === 0) {
    // nikt jeszcze nic nie polubił: pierwsze elementy z katalogu
    const { data } = await supabase.from('items').select('*').limit(limit);
    return data ?? [];
  }
  const { data } = await supabase.from('items').select('*').in('id', ids);
  return ids.map((id) => data.find((it) => it.id === id)).filter(Boolean);
}

app.get('/health', (req, res) => res.json({ ok: true }));

// "Dla Ciebie": polubione = positive, odrzucone = negative
app.get('/recommendations', requireUser, async (req, res) => {
  const { data: rated, error } = await supabase
    .from('interactions')
    .select('item_id, value')
    .eq('user_id', res.locals.user.id);
  if (error) return res.status(500).json({ error: error.message });

  const positive = rated.filter((r) => r.value === 1).map((r) => r.item_id);
  const negative = rated.filter((r) => r.value === -1).map((r) => r.item_id);
  const seen = [...positive, ...negative];

  if (positive.length === 0) {
    return res.json({ source: 'popular', items: await popularItems(seen) });
  }

  const category = req.query.category; // opcjonalnie ?category=Sci-Fi
  const result = await qdrant.query(COLLECTION, {
    query: { recommend: { positive, negative, strategy: 'average_vector' } },
    filter: {
      must_not: [{ has_id: seen }], // już ocenione nie wracają
      ...(category ? { must: [{ key: 'category', match: { value: String(category) } }] } : {}),
    },
    limit: 10,
    with_payload: true,
  });
  res.json({ source: 'qdrant', items: result.points.map(toItem) });
});

// "Podobne": najbliżsi sąsiedzi istniejącego punktu (zapytanie po ID)
app.get('/items/:id/similar', async (req, res) => {
  const id = Number(req.params.id);
  const result = await qdrant.query(COLLECTION, {
    query: id,
    filter: { must_not: [{ has_id: [id] }] },
    limit: 5,
    with_payload: true,
  });
  res.json({ items: result.points.map(toItem) });
});

// Wyszukiwanie po znaczeniu: tekst -> wektor liczy Qdrant Cloud Inference
app.get('/search', async (req, res) => {
  const text = String(req.query.q ?? '').trim();
  if (!text) return res.json({ items: [] });
  const result = await qdrant.query(COLLECTION, {
    query: { text, model: MODEL },
    limit: 10,
    with_payload: true,
  });
  res.json({ items: result.points.map(toItem) });
});

const port = Number(process.env.PORT ?? 3000);
app.listen(port, () => console.log(`API działa na porcie ${port}`));
```

Uruchomienie: `npm run dev`. Kod przeszedł kontrolę typów względem `@qdrant/js-client-rest` 1.20 i `@supabase/supabase-js` 2.120, a serwer zwraca `/health` i 401 bez tokenu. Na żywym klastrze i projekcie Supabase trzeba go jeszcze przetestować.

Szybki test z terminala, zanim powstanie aplikacja:

```bash
curl http://localhost:3000/health
curl "http://localhost:3000/items/1/similar"
curl -G http://localhost:3000/search --data-urlencode "q=podróże w kosmosie"

# token użytkownika testowego (hasło z rejestracji)
curl -X POST "$SUPABASE_URL/auth/v1/token?grant_type=password" \
  -H "apikey: <publishable key>" -H "Content-Type: application/json" \
  -d '{"email":"test@example.com","password":"haslo1234"}'
curl -H "Authorization: Bearer <access_token>" http://localhost:3000/recommendations
```

Filtr `must_not` z ID już ocenionych jest asekuracją. W teście na trybie in-memory klienta Qdrant punkty podane jako przykłady i punkt, od którego szukamy podobnych, i tak nie wracały w wynikach.

## Krok 5: React Native w Expo Go

Aplikacja ma trzy widoki: logowanie, katalog z przyciskami Lubię / Nie lubię i „Dla Ciebie”. Oceny zapisuje prosto do Supabase, a rekomendacje pobiera z Express.

1. Utwórzcie projekt i doinstalujcie Supabase ([quickstart Supabase dla Expo](https://supabase.com/docs/guides/getting-started/quickstarts/expo-react-native)):

```bash
npx create-expo-app@latest app --template blank-typescript
cd app
npx expo install @supabase/supabase-js react-native-url-polyfill expo-sqlite
```

Wersja SDK projektu musi pasować do Expo Go z App Store / Google Play. Jeśli Expo Go zgłosi niezgodność, utwórzcie projekt z tagiem starszego SDK, np. `--template blank-typescript@sdk-57`.

2. Plik `lib/supabase.ts` (sesja zapisuje się w pamięci telefonu):

```typescript
import 'react-native-url-polyfill/auto';
import 'expo-sqlite/localStorage/install';
import { createClient } from '@supabase/supabase-js';

export const supabase = createClient(
  process.env.EXPO_PUBLIC_SUPABASE_URL!,
  process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
  {
    auth: {
      storage: localStorage,
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: false,
    },
  },
);
```

3. Plik `lib/api.ts` — wywołania Express i zapis oceny:

```typescript
import { supabase } from './supabase';

const API_URL = process.env.EXPO_PUBLIC_API_URL;

export type Item = {
  id: number;
  title: string;
  category: string;
  image_url?: string | null;
  score?: number;
};

// Zapytanie do Express z tokenem zalogowanego użytkownika
export async function api<T>(path: string): Promise<T> {
  const { data } = await supabase.auth.getSession();
  const res = await fetch(`${API_URL}${path}`, {
    headers: { Authorization: `Bearer ${data.session?.access_token ?? ''}` },
  });
  if (!res.ok) throw new Error(`API ${res.status}`);
  return res.json();
}

// Ocena trafia prosto do Supabase; RLS pozwala zapisać tylko własną
export async function rate(itemId: number, value: 1 | -1) {
  const { data } = await supabase.auth.getSession();
  const userId = data.session?.user.id;
  if (!userId) return;
  const { error } = await supabase
    .from('interactions')
    .upsert({ user_id: userId, item_id: itemId, value });
  if (error) throw error;
}
```

4. Plik `App.tsx` — cała aplikacja bez biblioteki nawigacji:

```tsx
import { useEffect, useState } from 'react';
import { Button, FlatList, RefreshControl, Text, TextInput, View } from 'react-native';
import type { Session } from '@supabase/supabase-js';
import { supabase } from './lib/supabase';
import { api, rate, type Item } from './lib/api';

export default function App() {
  const [session, setSession] = useState<Session | null>(null);
  const [tab, setTab] = useState<'catalog' | 'forYou'>('catalog');

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = supabase.auth.onAuthStateChange((_event, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);

  if (!session) return <Login />;
  return (
    <View style={{ flex: 1, paddingTop: 56 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-around' }}>
        <Button title="Katalog" onPress={() => setTab('catalog')} />
        <Button title="Dla Ciebie" onPress={() => setTab('forYou')} />
        <Button title="Wyloguj" onPress={() => supabase.auth.signOut()} />
      </View>
      {tab === 'catalog' ? <Catalog /> : <ForYou />}
    </View>
  );
}

function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [msg, setMsg] = useState('');
  const signIn = async () => {
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    setMsg(error?.message ?? '');
  };
  const signUp = async () => {
    const { error } = await supabase.auth.signUp({ email, password });
    setMsg(error?.message ?? '');
  };
  return (
    <View style={{ flex: 1, justifyContent: 'center', padding: 24, gap: 12 }}>
      <TextInput placeholder="e-mail" autoCapitalize="none" value={email}
        onChangeText={setEmail} style={{ borderWidth: 1, padding: 10 }} />
      <TextInput placeholder="hasło" secureTextEntry value={password}
        onChangeText={setPassword} style={{ borderWidth: 1, padding: 10 }} />
      <Button title="Zaloguj" onPress={signIn} />
      <Button title="Załóż konto" onPress={signUp} />
      <Text>{msg}</Text>
    </View>
  );
}

// Katalog czyta prosto z Supabase (RLS: odczyt dla wszystkich)
function Catalog() {
  const [items, setItems] = useState<Item[]>([]);
  useEffect(() => {
    supabase.from('items').select('id, title, category, image_url').order('id')
      .then(({ data }) => setItems(data ?? []));
  }, []);
  return <ItemList items={items} />;
}

// "Dla Ciebie" pyta Express; pociągnięcie listy w dół odświeża
function ForYou() {
  const [items, setItems] = useState<Item[]>([]);
  const [source, setSource] = useState('');
  const [loading, setLoading] = useState(false);
  const load = async () => {
    setLoading(true);
    try {
      const data = await api<{ source: string; items: Item[] }>('/recommendations');
      setItems(data.items);
      setSource(data.source);
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => { load(); }, []);
  return <ItemList items={items} header={`Źródło: ${source}`} refreshing={loading} onRefresh={load} />;
}

function ItemList(props: {
  items: Item[]; header?: string; refreshing?: boolean; onRefresh?: () => void;
}) {
  return (
    <FlatList
      data={props.items}
      keyExtractor={(it) => String(it.id)}
      ListHeaderComponent={props.header ? <Text style={{ padding: 12 }}>{props.header}</Text> : undefined}
      refreshControl={props.onRefresh
        ? <RefreshControl refreshing={props.refreshing ?? false} onRefresh={props.onRefresh} />
        : undefined}
      renderItem={({ item }) => (
        <View style={{ padding: 12, borderBottomWidth: 1, borderColor: '#ddd' }}>
          <Text style={{ fontWeight: '600' }}>{item.title}</Text>
          <Text>{item.category}{item.score != null ? ` · podobieństwo ${item.score.toFixed(2)}` : ''}</Text>
          <View style={{ flexDirection: 'row', gap: 12, marginTop: 6 }}>
            <Button title="Lubię" onPress={() => rate(item.id, 1)} />
            <Button title="Nie lubię" onPress={() => rate(item.id, -1)} />
          </View>
        </View>
      )}
    />
  );
}
```

Kod aplikacji przeszedł kontrolę typów (tryb strict) względem `react-native` 0.89 i `@supabase/supabase-js` 2.120. Ekran „Podobne” to ćwiczenie na później: po dotknięciu elementu wywołajcie `api('/items/' + item.id + '/similar')`.

### Uruchomienie na telefonie

1. Zalogujcie się na to samo konto Expo w terminalu (`npx expo login`) i w Expo Go. Na iOS bez tego zeskanowanie kodu kończy się błędem.
2. Uruchomcie backend (`npm run dev`) i sprawdźcie w przeglądarce telefonu `http://<IP-komputera>:3000/health`. Odpowiedź `{"ok":true}` znaczy, że telefon widzi API.
3. W folderze `app` uruchomcie `npx expo start` i zeskanujcie kod QR: na iPhonie aparatem, na Androidzie w Expo Go.
4. Na iPhonie zezwólcie Expo Go na dostęp do sieci lokalnej (Ustawienia → Expo Go → Sieć lokalna).

Telefon i komputer muszą być w tej samej sieci Wi-Fi. Sieci publiczne i uczelniane często blokują ruch między urządzeniami; wtedy najprościej podłączyć komputer do hotspotu z telefonu. Sam Metro można też uruchomić przez `npx expo start --tunnel`, ale API nadal musi być osiągalne dla telefonu.

## Krok 6: zimny start, filtry i rozszerzenia

MVP już obsługuje zimny start (popularne) i pomija ocenione elementy. Rozszerzenia dodawajcie po jednym; każde daje osobny punkt pokazu.

| Rozszerzenie | Co zmienić | Trudność |
| --- | --- | --- |
| Wybór kategorii na start | Przy pierwszym logowaniu użytkownik wybiera 3 kategorie; do pierwszego polubienia popularne filtrujecie po nich | Mała |
| Same odrzucenia | Gdy użytkownik ma tylko „Nie lubię”, użyjcie strategii `best_score`, która działa bez pozytywów | Mała |
| Różnorodność | `qdrant.queryGroups` z `group_by: 'category'` i `group_size: 2`: najwyżej 2 elementy z kategorii | Mała |
| Ocena jakości | Ukryjcie po jednym polubieniu użytkownika i sprawdźcie, jak często wraca w top 10 (hit rate) | Średnia |
| Collaborative filtering | Druga kolekcja `users` z wektorami rzadkimi ocen, kod poniżej | Średnia |

### Collaborative filtering na wektorach rzadkich

Pomysł pochodzi z [tutorialu Qdrant](https://qdrant.tech/documentation/tutorials-search-engineering/collaborative-filtering/). Profil użytkownika to wektor rzadki: indeksy to ID elementów, wartości to oceny (1 lub −1). Szukamy użytkowników o podobnym profilu i polecamy to, co oni polubili, a my jeszcze nie znamy.

```javascript
// src/collab.js
import { qdrant } from './clients.js';

// jednorazowo: kolekcja użytkowników z samym wektorem rzadkim
export async function ensureUsers() {
  const { exists } = await qdrant.collectionExists('users');
  if (!exists) {
    await qdrant.createCollection('users', { vectors: {}, sparse_vectors: { ratings: {} } });
  }
}

// po każdej ocenie: profil = { ID elementu: ocena }
export async function saveProfile(userId, rated) {
  await qdrant.upsert('users', {
    points: [{
      id: userId, // UUID z Supabase Auth to poprawne ID punktu
      vector: { ratings: { indices: rated.map((r) => r.item_id), values: rated.map((r) => r.value) } },
      payload: { liked: rated.filter((r) => r.value === 1).map((r) => r.item_id) },
    }],
  });
}

// podobni użytkownicy -> ich polubienia, których jeszcze nie znam
export async function collaborative(userId, rated, limit = 10) {
  const seen = rated.map((r) => r.item_id);
  const similar = await qdrant.query('users', {
    query: { indices: seen, values: rated.map((r) => r.value) },
    using: 'ratings',
    filter: { must_not: [{ has_id: [userId] }] },
    limit: 20,
    with_payload: true,
  });
  const scores = new Map();
  for (const u of similar.points) {
    if (u.score <= 0) continue; // gust przeciwny do mojego
    for (const itemId of u.payload.liked) {
      if (!seen.includes(itemId)) scores.set(itemId, (scores.get(itemId) ?? 0) + u.score);
    }
  }
  return [...scores.entries()].sort((a, b) => b[1] - a[1]).slice(0, limit);
}
```

Podobieństwo wektorów rzadkich to iloczyn skalarny. W teście użytkownik o przeciwnym guście dostał wynik −1, stąd warunek `u.score <= 0`.

Ta metoda potrzebuje wielu ocen od wielu osób. Przed pokazem poproście znajomych o po kilkanaście ocen albo wygenerujcie testowych użytkowników skryptem.

Hybryda to połączenie obu list w Express, np. 7 pozycji z content-based i 3 z collaborative. Na prezentacji dobrze widać wtedy, że druga lista „wychodzi” poza ulubioną kategorię.

## Scenariusz demo i plan prezentacji

Prezentacja to 5 slajdów teorii i około 10 minut pokazu na żywo. Pokaz przechodzi przez wszystkie cztery elementy stacku w kolejności, w jakiej płyną dane.

### Slajdy

1. Problem: za dużo treści, za mało czasu. Rekomendacje znane z Netflixa, Spotify i sklepów.
2. Trzy podejścia: content-based, collaborative, hybrydowe (tabela z sekcji „Minimum teorii”).
3. Embeddingi i kosinus: opis zamienia się w 384 liczby, a podobne znaczenie daje bliskie wektory.
4. Architektura: diagram z tego dokumentu.
5. Recommendation API: positive, negative i wzór na wektor zapytania.

### Pokaz na żywo

1. **Qdrant Web UI, zakładka Visualize.** Punkty układają się w grupy kategorii, mimo że model nie znał kategorii, tylko opisy. Zapytanie ([składnia z przewodnika po Web UI](https://computingforgeeks.com/qdrant-web-ui-guide/)):

```json
{
  "limit": 500,
  "algorithm": "UMAP",
  "color_by": { "payload": "category" }
}
```

2. **Konsola Web UI.** Ręczna rekomendacja: dwa polubione, jeden odrzucony.

```http
POST collections/items/points/query
{
  "query": { "recommend": { "positive": [1, 2], "negative": [15] } },
  "limit": 5,
  "with_payload": ["title", "category"]
}
```

3. **Telefon, nowe konto.** „Dla Ciebie” pokazuje „Źródło: popular” — to zimny start.
4. **Trzy polubienia z jednej kategorii.** Po odświeżeniu: „Źródło: qdrant” i lista z tą kategorią oraz wynikami podobieństwa.
5. **„Nie lubię” na jednym wyniku.** Po odświeżeniu lista się przesuwa: to działanie przykładu negatywnego.
6. **Supabase Table Editor.** W tabeli `interactions` widać właśnie dodane oceny.
7. **Wyszukiwanie po znaczeniu.** `/search?q=...` znajduje element, który nie ma żadnego wspólnego słowa z zapytaniem.

### Plan awaryjny

- Nagrajcie cały pokaz jako film dzień wcześniej.
- Dzień przed prezentacją „obudźcie” klaster Qdrant i projekt Supabase: oba darmowe plany wstrzymują usługi po tygodniu bezczynności.
- Miejcie hotspot z telefonu i przygotowane konto testowe z kilkoma ocenami.

## Podział pracy, kolejność i typowe problemy

Każdy element stacku dostaje właściciela, a integracja zaczyna się dopiero wtedy, gdy każdy kawałek działa osobno.

| Rola | Zakres | Gotowe, gdy |
| --- | --- | --- |
| Dane i Supabase | `items.csv`, tabele, RLS, logowanie | Katalog jest w Table Editorze, konto testowe się loguje |
| Qdrant | Klaster, `sync.js`, Web UI | Visualize pokazuje grupy kategorii |
| Backend | `server.js`, testy przez curl | `/recommendations` zwraca listę dla tokenu testowego |
| Aplikacja | Expo, ekrany, połączenie z API | Telefon pokazuje „Dla Ciebie” |
| Prezentacja (przy 4 osobach) | Slajdy, scenariusz, nagranie | Próba generalna mieści się w czasie |

Kolejność prac:

1. Konta, temat i `items.csv`.
2. Supabase: tabele, RLS, import danych, logowanie.
3. Qdrant: kolekcja i `npm run sync`, sprawdzenie w Web UI.
4. Express: endpointy i testy przez curl.
5. Aplikacja: logowanie i katalog, potem „Dla Ciebie”.
6. Integracja na telefonie.
7. Jedno rozszerzenie i próba generalna.

Po kroku 2 kroki 3, 4 i 5 mogą iść równolegle: aplikacja do momentu „Dla Ciebie” potrzebuje tylko Supabase.

### Lista kontrolna przed pokazem

- [ ] Klaster Qdrant i projekt Supabase otwarte dzień wcześniej (oba są aktywne)
- [ ] `npm run sync` uruchomiony po ostatniej zmianie danych
- [ ] Telefon otwiera `http://<IP-komputera>:3000/health`
- [ ] Wszyscy zalogowani na właściwe konto w Expo Go i w CLI
- [ ] Dwa konta testowe: puste (zimny start) i z ocenami
- [ ] Nagranie zapasowe pokazu

### Typowe problemy

| Objaw | Przyczyna | Rozwiązanie |
| --- | --- | --- |
| Expo Go zgłasza niezgodną wersję projektu | SDK projektu inne niż w Expo Go ze sklepu | Projekt z szablonem z tagiem `@sdk-XX` zgodnym z Expo Go |
| iOS: błąd konta po zeskanowaniu QR | Brak logowania w CLI albo w Expo Go | `npx expo login` i logowanie w Expo Go na to samo konto |
| iPhone nie ładuje projektu | Brak uprawnienia Sieć lokalna | Ustawienia → Expo Go → Sieć lokalna |
| `Network request failed` w „Dla Ciebie” | `localhost` w adresie API, inna sieć albo zapora | IP komputera, ta sama sieć, zgoda zapory dla Node.js |
| 401 z Express | Brak lub wygasły token | Wylogowanie i ponowne logowanie; sprawdzenie nagłówka Authorization |
| Ocena się nie zapisuje (błąd RLS) | Brak sesji albo `user_id` innego użytkownika | `user_id` zawsze z bieżącej sesji, jak w `rate()` |
| Qdrant: błąd wymiaru wektora | Kolekcja ma inny rozmiar niż model | Usunięcie kolekcji i ponowny `sync` z `size: 384` |
| Pusta lista z Qdrant | Brak `sync` albo inne ID niż w Supabase | `npm run sync` |
| Rejestracja nie działa | Włączone potwierdzanie maila | Wyłączenie Confirm email |
| Nowe wartości z `.env` nie działają w aplikacji | Expo czyta `.env` przy starcie | Restart `npx expo start`, w razie potrzeby z `-c` |
| Usługa nie odpowiada po przerwie | Wstrzymanie po tygodniu bezczynności | Reactivate w Qdrant Cloud, Resume project w Supabase |

## Źródła

- [Qdrant: Explore the data (Recommendation API, strategie)](https://qdrant.tech/documentation/search/explore/)
- [Qdrant: Cloud Inference — użycie w kodzie](https://qdrant.tech/documentation/embeddings/qdrant-cloud-inference/)
- [Qdrant: Inference in Managed Cloud (modele darmowe, regiony)](https://qdrant.tech/documentation/cloud/inference/)
- [Qdrant: Cloud Inference — strona produktu](https://qdrant.tech/cloud-inference/)
- [Qdrant: Creating a Cloud Cluster (darmowy klaster)](https://qdrant.tech/documentation/cloud/create-cluster/)
- [Qdrant: Collaborative filtering — tutorial](https://qdrant.tech/documentation/tutorials-search-engineering/collaborative-filtering/)
- [Qdrant: Web UI](https://qdrant.tech/documentation/web-ui/)
- [Przewodnik po Qdrant Web UI (Visualize, Console)](https://computingforgeeks.com/qdrant-web-ui-guide/)
- [Supabase: API keys](https://supabase.com/docs/guides/api/api-keys)
- [Supabase: pgvector](https://supabase.com/docs/guides/database/extensions/pgvector)
- [Supabase: cennik i limity planu Free](https://supabase.com/pricing)
- [Supabase: billing — projekty na planie Free](https://supabase.com/docs/guides/platform/billing-on-supabase)
- [Supabase: quickstart Expo React Native](https://supabase.com/docs/guides/getting-started/quickstarts/expo-react-native)
- [Supabase: limity wbudowanego SMTP](https://supabase.com/docs/guides/auth/auth-smtp)
- [Supabase: import danych z CSV](https://supabase.com/docs/guides/database/import-data)
- [Expo: SDK 58 — informacja o wydaniu i Expo Go](https://expo.dev/changelog/sdk-58)
- [Expo: logowanie wymagane w Expo Go](https://expo.dev/changelog/expo-go-57-login)
- [Expo: problemy z połączeniem z serwerem deweloperskim](https://docs.expo.dev/troubleshooting/development-server-connection/)
- [Hugging Face: Xenova/all-MiniLM-L6-v2 (Transformers.js)](https://huggingface.co/Xenova/all-MiniLM-L6-v2)
