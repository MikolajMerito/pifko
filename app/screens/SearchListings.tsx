import { useCallback, useEffect, useState } from "react"
import { Button, StyleSheet, Text, TextInput, View } from "react-native"

import ListingsList from "../components/ListingsList"
import { listCategories, searchListings, type Category, type Listing } from "../lib/listings"

export default function SearchListings({ onSelect }: { onSelect: (listing: Listing) => void }) {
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
    listCategories().then(setCategories).catch(() => setCategories([]))
  }, [])

  const runSearch = useCallback(async () => {
    setLoading(true)
    setError("")
    setSearched(true)
    try {
      const price = Number(maxPrice)
      setListings(
        await searchListings({
          q: query.trim() || undefined,
          city: city.trim() || undefined,
          categoryId,
          maxPrice: maxPrice.trim() && Number.isFinite(price) && price > 0 ? price : null,
        }),
      )
    } catch {
      setError("Nie udało się wyszukać. Sprawdź, czy API działa.")
    } finally {
      setLoading(false)
    }
  }, [query, city, categoryId, maxPrice])

  return (
    <View style={styles.container}>
      <View style={styles.form}>
        <TextInput
          placeholder="np. coś do czyszczenia tarasu"
          value={query}
          onChangeText={setQuery}
          onSubmitEditing={() => void runSearch()}
          returnKeyType="search"
          style={styles.input}
        />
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
        emptyText={searched ? "Brak wyników. Zmień zapytanie lub filtry." : "Opisz, czego potrzebujesz, i naciśnij Szukaj."}
        onRefresh={() => void runSearch()}
        onSelect={onSelect}
      />
    </View>
  )
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  form: { padding: 12, gap: 8 },
  input: { borderWidth: 1, borderColor: "#ccc", borderRadius: 6, padding: 10 },
  categories: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
})
