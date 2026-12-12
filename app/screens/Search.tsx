import { useCallback, useState } from "react"
import { Button, StyleSheet, TextInput, View } from "react-native"

import ItemList from "../components/ItemList"
import { rate, searchItems, type Item } from "../lib/api"

export default function Search() {
  const [query, setQuery] = useState("")
  const [items, setItems] = useState<Item[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")
  const [searched, setSearched] = useState(false)

  const runSearch = useCallback(async () => {
    const text = query.trim()
    if (!text) {
      setItems([])
      setSearched(false)
      return
    }

    setLoading(true)
    setError("")
    setSearched(true)
    try {
      setItems(await searchItems(text))
    } catch {
      setError("Nie udało się wyszukać. Sprawdź, czy API działa.")
    } finally {
      setLoading(false)
    }
  }, [query])

  async function handleRate(id: number, value: 1 | -1) {
    try {
      await rate(id, value)
    } catch {
      setError("Nie udało się zapisać oceny.")
    }
  }

  return (
    <View style={styles.container}>
      <View style={styles.form}>
        <TextInput
          placeholder="np. podróże w kosmosie"
          value={query}
          onChangeText={setQuery}
          onSubmitEditing={() => void runSearch()}
          returnKeyType="search"
          style={styles.input}
        />
        <Button title="Szukaj" disabled={loading} onPress={() => void runSearch()} />
      </View>
      <ItemList
        items={items}
        loading={loading}
        error={error}
        header={searched ? `Wyniki dla: ${query.trim()}` : undefined}
        emptyText={searched ? "Brak wyników. Spróbuj innego opisu." : "Wpisz, czego szukasz, i naciśnij Szukaj."}
        onRefresh={() => void runSearch()}
        onRate={handleRate}
      />
    </View>
  )
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  form: { padding: 12, gap: 8 },
  input: { borderWidth: 1, borderColor: "#ccc", borderRadius: 6, padding: 10 },
})
