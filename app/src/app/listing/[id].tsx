import { Stack, useLocalSearchParams } from "expo-router"
import { useEffect, useState } from "react"
import { Button, ScrollView, StyleSheet, Text, TextInput, View } from "react-native"
import { SafeAreaView } from "react-native-safe-area-context"

import { apiErrorMessage } from "@/lib/api"
import {
  getListing,
  getOwner,
  listCategories,
  recordView,
  TYPE_LABEL,
  UNIT_LABEL,
  type Category,
  type Listing,
  type Owner,
} from "@/lib/listings"
import { createReservation, priceFor } from "@/lib/reservations"
import { useSession } from "@/lib/session"

export default function ListingDetailsScreen() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const { session } = useSession()
  const listingId = Number(id)

  const [listing, setListing] = useState<Listing | null>(null)
  const [owner, setOwner] = useState<Owner | null>(null)
  const [categories, setCategories] = useState<Category[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [startDate, setStartDate] = useState("")
  const [endDate, setEndDate] = useState("")
  const [booking, setBooking] = useState(false)
  const [message, setMessage] = useState("")
  const [success, setSuccess] = useState("")

  useEffect(() => {
    let active = true

    async function load() {
      if (!Number.isInteger(listingId) || listingId < 1) {
        setError("Nieprawidłowy identyfikator oferty.")
        setLoading(false)
        return
      }

      try {
        const [found, cats] = await Promise.all([getListing(listingId), listCategories()])
        if (!active) return
        if (!found) {
          setError("Nie znaleziono oferty.")
          return
        }
        setListing(found)
        setCategories(cats)
        void getOwner(found.owner_id)
          .then((result) => {
            if (active) setOwner(result)
          })
          .catch(() => {})
        recordView(found.id).catch(() => {})
      } catch (cause) {
        if (active) setError(apiErrorMessage(cause, "Nie udało się pobrać oferty."))
      } finally {
        if (active) setLoading(false)
      }
    }

    void load()

    return () => {
      active = false
    }
  }, [listingId])

  const price = listing ? priceFor(listing, startDate, endDate) : null
  const category = categories.find((entry) => entry.id === listing?.category_id)
  const isOwner = listing?.owner_id === session?.user.id
  const available =
    listing?.available_from && listing?.available_to
      ? `${listing.available_from} – ${listing.available_to}`
      : listing?.available_from
        ? `od ${listing.available_from}`
        : listing?.available_to
          ? `do ${listing.available_to}`
          : "terminy do ustalenia"

  async function book() {
    if (!listing) return
    setMessage("")
    setSuccess("")

    if (!startDate.trim() || !endDate.trim()) {
      setMessage("Podaj datę początku i końca rezerwacji.")
      return
    }
    if (Number.isNaN(Date.parse(startDate)) || Number.isNaN(Date.parse(endDate))) {
      setMessage("Daty muszą być w formacie RRRR-MM-DD.")
      return
    }
    if (endDate < startDate) {
      setMessage("Data końca nie może być wcześniejsza niż początku.")
      return
    }

    setBooking(true)
    try {
      const reservation = await createReservation({
        listingId: listing.id,
        startDate,
        endDate,
      })
      setSuccess(`Rezerwacja #${reservation.id} złożona. Cena: ${reservation.price} zł.`)
    } catch (cause) {
      setMessage(apiErrorMessage(cause, "Nie udało się złożyć rezerwacji. Sprawdź daty."))
    } finally {
      setBooking(false)
    }
  }

  if (loading) {
    return (
      <SafeAreaView style={styles.centered} edges={["bottom"]}>
        <Text>Ładowanie…</Text>
      </SafeAreaView>
    )
  }

  if (error || !listing) {
    return (
      <SafeAreaView style={styles.centered} edges={["bottom"]}>
        <Text style={styles.error}>{error || "Nie znaleziono oferty."}</Text>
      </SafeAreaView>
    )
  }

  return (
    <SafeAreaView style={styles.flex} edges={["bottom"]}>
      <Stack.Screen options={{ title: listing.title }} />
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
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
        <Text>
          {listing.status === "available" ? `Dostępne, ${available}` : "Obecnie niedostępne"}
        </Text>

        {isOwner ? (
          <Text style={styles.note}>To Twoja oferta. Możesz nią zarządzać w zakładce „Moje oferty”.</Text>
        ) : listing.status === "available" ? (
          <>
            <Text style={styles.section}>Rezerwacja</Text>
            <TextInput
              placeholder="od (RRRR-MM-DD)"
              value={startDate}
              onChangeText={setStartDate}
              autoCapitalize="none"
              style={styles.input}
            />
            <TextInput
              placeholder="do (RRRR-MM-DD)"
              value={endDate}
              onChangeText={setEndDate}
              autoCapitalize="none"
              style={styles.input}
            />
            {price !== null ? <Text>Do zapłaty: {price} zł</Text> : null}
            <View style={styles.bookButton}>
              <Button title="Zarezerwuj" disabled={booking || price === null} onPress={() => void book()} />
            </View>
            {message ? <Text style={styles.error}>{message}</Text> : null}
            {success ? <Text style={styles.success}>{success}</Text> : null}
          </>
        ) : (
          <Text style={styles.note}>Ta oferta jest tymczasowo wstrzymana.</Text>
        )}
      </ScrollView>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  centered: { flex: 1, alignItems: "center", justifyContent: "center", padding: 24 },
  container: { padding: 16, gap: 8 },
  title: { fontSize: 24, fontWeight: "600", marginTop: 8 },
  meta: { color: "#666" },
  price: { fontSize: 18, fontWeight: "600", marginTop: 4 },
  section: { fontWeight: "600", marginTop: 16 },
  description: { color: "#333", lineHeight: 20 },
  input: { borderWidth: 1, borderColor: "#ccc", borderRadius: 6, padding: 10 },
  bookButton: { marginTop: 8 },
  note: { color: "#666", marginTop: 16 },
  error: { color: "#a00", marginTop: 8 },
  success: { color: "#176b2c", marginTop: 8 },
})
