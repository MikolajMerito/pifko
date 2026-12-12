import { useState } from "react"
import { Button, ScrollView, StyleSheet, Text, TextInput, View } from "react-native"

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

export default function ListingForm({ categories, initial, onSaved, onCancel }: Props) {
  const [title, setTitle] = useState(initial?.title ?? "")
  const [description, setDescription] = useState(initial?.description ?? "")
  const [type, setType] = useState<ListingInput["type"]>(initial?.type ?? "item")
  const [categoryId, setCategoryId] = useState<number | null>(initial?.category_id ?? null)
  const [price, setPrice] = useState(initial ? String(initial.price) : "")
  const [priceUnit, setPriceUnit] = useState<ListingInput["price_unit"]>(initial?.price_unit ?? "day")
  const [city, setCity] = useState(initial?.city ?? "")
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
      }

      if (initial) await updateListing(initial.id, payload)
      else await createListing(payload)

      onSaved()
    } catch {
      setError("Nie udało się zapisać oferty. Sprawdź, czy API działa.")
    } finally {
      setBusy(false)
    }
  }

  return (
    <ScrollView contentContainerStyle={styles.form}>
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

      {error ? <Text style={styles.error}>{error}</Text> : null}
      <Button title="Zapisz" disabled={busy} onPress={() => void submit()} />
      <Button title="Anuluj" onPress={onCancel} />
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  form: { padding: 16, gap: 10 },
  heading: { fontSize: 20, fontWeight: "600", marginBottom: 6 },
  label: { color: "#666", marginTop: 4 },
  input: { borderWidth: 1, borderColor: "#ccc", borderRadius: 6, padding: 10 },
  textarea: { minHeight: 90, textAlignVertical: "top" },
  choices: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  error: { color: "#a00" },
})
