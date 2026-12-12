import { useEffect, useState } from "react"
import { Button, ScrollView, StyleSheet, Text, TextInput, View } from "react-native"

import {
  getOwner,
  listCategories,
  recordView,
  TYPE_LABEL,
  UNIT_LABEL,
  type Category,
  type Listing,
  type Owner,
} from "../lib/listings"
import { createReservation, priceFor } from "../lib/reservations"

type Props = {
  listing: Listing
  onBack: () => void
}

export default function ListingDetails({ listing, onBack }: Props) {
  const [owner, setOwner] = useState<Owner | null>(null)
  const [categories, setCategories] = useState<Category[]>([])
  const [startDate, setStartDate] = useState("")
  const [endDate, setEndDate] = useState("")
  const [booking, setBooking] = useState(false)
  const [message, setMessage] = useState("")

  const price = priceFor(listing, startDate, endDate)

  async function book() {
    setMessage("")
    setBooking(true)
    try {
      const reservation = await createReservation({
        listingId: listing.id,
        startDate,
        endDate,
      })
      setMessage(`Rezerwacja #${reservation.id} złożona. Cena: ${reservation.price} zł.`)
    } catch {
      setMessage("Nie udało się złożyć rezerwacji. Sprawdź daty i spróbuj ponownie.")
    } finally {
      setBooking(false)
    }
  }

  useEffect(() => {
    let active = true

    getOwner(listing.owner_id)
      .then((result) => {
        if (active) setOwner(result)
      })
      .catch(() => {})
    listCategories()
      .then((result) => {
        if (active) setCategories(result)
      })
      .catch(() => {})
    recordView(listing.id).catch(() => {})

    return () => {
      active = false
    }
  }, [listing.id, listing.owner_id])

  const category = categories.find((entry) => entry.id === listing.category_id)
  const available = listing.available_from && listing.available_to
    ? `${listing.available_from} – ${listing.available_to}`
    : "terminy do ustalenia"

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Button title="← Wróć" onPress={onBack} />
      <Text style={styles.title}>{listing.title}</Text>
      <Text style={styles.meta}>
        {TYPE_LABEL[listing.type]} · {category?.name ?? "Bez kategorii"} · {listing.city}
      </Text>
      <Text style={styles.price}>
        {listing.price} zł {UNIT_LABEL[listing.price_unit]}
      </Text>

      <Text style={styles.section}>Opis</Text>
      <Text style={styles.description}>{listing.description}</Text>

      <Text style={styles.section}>Oferuje</Text>
      <Text>
        {owner?.name || "Użytkownik"}
        {owner?.city ? ` · ${owner.city}` : ""}
        {owner ? ` · ocena ${Number(owner.rating).toFixed(1)}` : ""}
      </Text>

      <Text style={styles.section}>Dostępność</Text>
      <Text>{listing.status === "available" ? `Dostępne, ${available}` : "Obecnie niedostępne"}</Text>

      <Text style={styles.section}>Rezerwacja</Text>
      <TextInput
        placeholder="od (RRRR-MM-DD)"
        value={startDate}
        onChangeText={setStartDate}
        style={styles.input}
      />
      <TextInput
        placeholder="do (RRRR-MM-DD)"
        value={endDate}
        onChangeText={setEndDate}
        style={styles.input}
      />
      {price !== null ? <Text>Do zapłaty: {price} zł</Text> : null}
      <View style={styles.bookButton}>
        <Button title="Zarezerwuj" disabled={booking || price === null} onPress={() => void book()} />
      </View>
      {message ? <Text style={styles.message}>{message}</Text> : null}
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  container: { padding: 16, gap: 8 },
  title: { fontSize: 24, fontWeight: "600", marginTop: 8 },
  meta: { color: "#666" },
  price: { fontSize: 18, fontWeight: "600", marginTop: 4 },
  section: { fontWeight: "600", marginTop: 16 },
  description: { color: "#333", lineHeight: 20 },
  input: { borderWidth: 1, borderColor: "#ccc", borderRadius: 6, padding: 10 },
  bookButton: { marginTop: 8 },
  message: { color: "#a00", marginTop: 8 },
})
