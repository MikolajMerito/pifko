import { useRouter } from "expo-router"
import { useCallback, useEffect, useState } from "react"
import { Button, Pressable, StyleSheet, Text, TextInput, View } from "react-native"

import ListingsList from "@/components/ListingsList"
import { apiErrorMessage } from "@/lib/api"
import { listCategories, searchListings, type Category, type Listing } from "@/lib/listings"

// Short examples a person can tap instead of inventing a query. They cover
// different categories and match the demo catalog's wording.
const HINTS = [
  "wiertarka do betonu",
  "namiot dla 4 osób",
  "myjka do tarasu",
  "pomoc przy przeprowadzce",
  "projektor na wieczór filmowy",
]

export default function SearchScreen() {
  const router = useRouter()
  const [categories, setCategories] = useState<Category[]>([])
  const [listings, setListings] = useState<Listing[]>([])
  const [query, setQuery] = useState("")
  const [city, setCity] = useState("")
  const [maxPrice, setMaxPrice] = useState("")
  const [categoryId, setCategoryId] = useState<number | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")
  const [searched, setSearched] = useState(false)

  useEffect(() => {
    listCategories()
      .then(setCategories)
      .catch(() => setCategories([]))
  }, [])

  const runSearch = useCallback(async () => {
    setSearched(true)
    setError("")

    const rawPrice = maxPrice.trim()
    let price: number | null = null
    if (rawPrice) {
      const parsed = Number(rawPrice)
      if (!Number.isFinite(parsed) || parsed < 0) {
        setError("Cena musi być liczbą zero lub większą.")
        return
      }
      price = parsed
    }

    setLoading(true)
    try {
      setListings(
        await searchListings({
          q: query.trim() || undefined,
          city: city.trim() || undefined,
          categoryId,
          maxPrice: price,
        }),
      )
    } catch (cause) {
      setError(apiErrorMessage(cause, "Nie udało się wyszukać. Sprawdź, czy API działa."))
    } finally {
      setLoading(false)
    }
  }, [query, city, categoryId, maxPrice])

  return (
    <View style={styles.container}>
      <View style={styles.form}>
        <TextInput
          placeholder="np. wiertarka do betonu"
          value={query}
          onChangeText={setQuery}
          onSubmitEditing={() => void runSearch()}
          returnKeyType="search"
          style={styles.input}
        />
        <View style={styles.hints}>
          {HINTS.map((hint) => (
            <Pressable
              key={hint}
              onPress={() => setQuery(hint)}
              style={({ pressed }) => [styles.hint, pressed && styles.hintPressed]}
            >
              <Text style={styles.hintText}>{hint}</Text>
            </Pressable>
          ))}
        </View>
        <TextInput
          placeholder="miasto, np. Gdańsk"
          value={city}
          onChangeText={setCity}
          style={styles.input}
        />
        <TextInput
          placeholder="cena maks. w zł"
          value={maxPrice}
          onChangeText={setMaxPrice}
          keyboardType="numeric"
          style={styles.input}
        />
        <View style={styles.categories}>
          <Button title="Wszystkie" onPress={() => setCategoryId(null)} />
          {categories.map((category) => (
            <Button
              key={category.id}
              title={category.id === categoryId ? `✓ ${category.name}` : category.name}
              onPress={() => setCategoryId(category.id)}
            />
          ))}
        </View>
        <Button title="Szukaj" disabled={loading} onPress={() => void runSearch()} />
      </View>
      <ListingsList
        listings={listings}
        categories={categories}
        loading={loading}
        error={error}
        header={searched ? "Wyniki wyszukiwania" : undefined}
        emptyText={
          searched
            ? "Brak wyników. Zmień zapytanie lub filtry."
            : "Wybierz podpowiedź powyżej albo opisz, czego potrzebujesz."
        }
        onRefresh={() => void runSearch()}
        onSelect={(listing) => router.push(`/listing/${listing.id}`)}
      />
    </View>
  )
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  form: { padding: 12, gap: 8 },
  input: { borderWidth: 1, borderColor: "#ccc", borderRadius: 6, padding: 10 },
  hints: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  hint: {
    borderWidth: 1,
    borderColor: "#bbb",
    borderRadius: 14,
    paddingHorizontal: 10,
    paddingVertical: 6,
    backgroundColor: "#f6f6f6",
  },
  hintPressed: { backgroundColor: "#e4e4e4" },
  hintText: { fontSize: 13, color: "#333" },
  categories: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
})
