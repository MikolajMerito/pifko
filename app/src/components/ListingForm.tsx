import { useState } from "react"
import { Button, ScrollView, StyleSheet, Text, TextInput, View } from "react-native"
import { SafeAreaView } from "react-native-safe-area-context"

import { apiErrorMessage } from "../lib/api"
import {
  createListing,
  UNIT_LABEL,
  updateListing,
  type Category,
  type Listing,
  type ListingInput,
} from "../lib/listings"

type Props = {
  categories: Category[]
  initial?: Listing
  onSaved: () => void
  onCancel: () => void
}

const UNITS: ListingInput["price_unit"][] = ["day", "hour", "fixed"]
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/

function validDate(value: string) {
  if (!ISO_DATE.test(value)) return false
  const parsed = new Date(`${value}T00:00:00Z`)
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value
}

export default function ListingForm({ categories, initial, onSaved, onCancel }: Props) {
  const [title, setTitle] = useState(initial?.title ?? "")
  const [description, setDescription] = useState(initial?.description ?? "")
  const [type, setType] = useState<ListingInput["type"]>(initial?.type ?? "item")
  const [categoryId, setCategoryId] = useState<number | null>(initial?.category_id ?? null)
  const [price, setPrice] = useState(initial ? String(initial.price) : "")
  const [priceUnit, setPriceUnit] = useState<ListingInput["price_unit"]>(initial?.price_unit ?? "day")
  const [city, setCity] = useState(initial?.city ?? "")
  const [availableFrom, setAvailableFrom] = useState(initial?.available_from ?? "")
  const [availableTo, setAvailableTo] = useState(initial?.available_to ?? "")
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")

  async function submit() {
    setError("")
    if (!title.trim() || !description.trim() || !city.trim()) {
      setError("Uzupełnij tytuł, opis i miasto.")
      return
    }
    if (!categoryId) {
      setError("Wybierz kategorię.")
      return
    }
    const priceValue = Number(price)
    if (!price.trim() || !Number.isFinite(priceValue) || priceValue < 0) {
      setError("Podaj poprawną cenę.")
      return
    }

    const from = availableFrom.trim()
    const to = availableTo.trim()
    if (from && !validDate(from)) {
      setError("Data „dostępne od” musi być w formacie RRRR-MM-DD.")
      return
    }
    if (to && !validDate(to)) {
      setError("Data „dostępne do” musi być w formacie RRRR-MM-DD.")
      return
    }
    if (from && to && to < from) {
      setError("Data końca dostępności nie może być wcześniejsza niż początku.")
      return
    }

    setBusy(true)
    try {
      const payload: ListingInput = {
        title: title.trim(),
        description: description.trim(),
        type,
        category_id: categoryId,
        price: priceValue,
        price_unit: priceUnit,
        city: city.trim(),
        available_from: from || null,
        available_to: to || null,
      }

      if (initial) await updateListing(initial.id, payload)
      else await createListing(payload)

      onSaved()
    } catch (cause) {
      setError(
        apiErrorMessage(cause, "Nie udało się zapisać oferty. Sprawdź, czy API działa."),
      )
    } finally {
      setBusy(false)
    }
  }

  return (
    <SafeAreaView style={styles.flex} edges={["bottom"]}>
      <ScrollView contentContainerStyle={styles.form} keyboardShouldPersistTaps="handled">
        <Text style={styles.heading}>{initial ? "Edytuj ofertę" : "Nowa oferta"}</Text>
        <TextInput placeholder="tytuł" value={title} onChangeText={setTitle} style={styles.input} />
        <TextInput
          placeholder="opis"
          value={description}
          onChangeText={setDescription}
          multiline
          style={[styles.input, styles.textarea]}
        />

        <Text style={styles.label}>Typ: {type === "item" ? "Przedmiot" : "Usługa"}</Text>
        <View style={styles.choices}>
          <Button title="Przedmiot" onPress={() => setType("item")} />
          <Button title="Usługa" onPress={() => setType("service")} />
        </View>

        <Text style={styles.label}>Kategoria</Text>
        <View style={styles.choices}>
          {categories.map((category) => (
            <Button
              key={category.id}
              title={category.id === categoryId ? `✓ ${category.name}` : category.name}
              onPress={() => setCategoryId(category.id)}
            />
          ))}
        </View>

        <TextInput
          placeholder="cena w zł"
          value={price}
          onChangeText={setPrice}
          keyboardType="numeric"
          style={styles.input}
        />
        <View style={styles.choices}>
          {UNITS.map((unit) => (
            <Button
              key={unit}
              title={unit === priceUnit ? `✓ ${UNIT_LABEL[unit]}` : UNIT_LABEL[unit]}
              onPress={() => setPriceUnit(unit)}
            />
          ))}
        </View>

        <TextInput placeholder="miasto" value={city} onChangeText={setCity} style={styles.input} />

        <Text style={styles.label}>Dostępność (opcjonalnie)</Text>
        <TextInput
          placeholder="dostępne od (RRRR-MM-DD)"
          value={availableFrom}
          onChangeText={setAvailableFrom}
          autoCapitalize="none"
          style={styles.input}
        />
        <TextInput
          placeholder="dostępne do (RRRR-MM-DD)"
          value={availableTo}
          onChangeText={setAvailableTo}
          autoCapitalize="none"
          style={styles.input}
        />

        {error ? <Text style={styles.error}>{error}</Text> : null}
        <Button title="Zapisz" disabled={busy} onPress={() => void submit()} />
        <Button title="Anuluj" onPress={onCancel} />
      </ScrollView>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  form: { padding: 16, gap: 10 },
  heading: { fontSize: 20, fontWeight: "600", marginBottom: 6 },
  label: { color: "#666", marginTop: 4 },
  input: { borderWidth: 1, borderColor: "#ccc", borderRadius: 6, padding: 10 },
  textarea: { minHeight: 90, textAlignVertical: "top" },
  choices: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  error: { color: "#a00" },
})
