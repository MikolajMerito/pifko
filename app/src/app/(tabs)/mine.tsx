import { useFocusEffect, useRouter } from "expo-router"
import { useCallback, useState } from "react"
import { Button, StyleSheet, View } from "react-native"

import ListingsList from "@/components/ListingsList"
import { apiErrorMessage } from "@/lib/api"
import {
  listCategories,
  listMyListings,
  updateListing,
  type Category,
  type Listing,
} from "@/lib/listings"

export default function MyListingsScreen() {
  const router = useRouter()
  const [listings, setListings] = useState<Listing[]>([])
  const [categories, setCategories] = useState<Category[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")

  const load = useCallback(async () => {
    setLoading(true)
    setError("")
    try {
      const [items, cats] = await Promise.all([listMyListings(), listCategories()])
      setListings(items)
      setCategories(cats)
    } catch (cause) {
      setError(apiErrorMessage(cause, "Nie udało się pobrać Twoich ofert."))
    } finally {
      setLoading(false)
    }
  }, [])

  useFocusEffect(
    useCallback(() => {
      void load()
    }, [load]),
  )

  async function toggleStatus(listing: Listing) {
    setError("")
    try {
      await updateListing(listing.id, {
        status: listing.status === "available" ? "unavailable" : "available",
      })
      await load()
    } catch (cause) {
      setError(apiErrorMessage(cause, "Nie udało się zmienić statusu oferty."))
    }
  }

  return (
    <View style={styles.container}>
      <View style={styles.addButton}>
        <Button title="Dodaj ofertę" onPress={() => router.push("/listing/new")} />
      </View>
      <ListingsList
        listings={listings}
        categories={categories}
        loading={loading}
        error={error}
        emptyText="Nie masz jeszcze żadnych ofert. Dodaj pierwszą."
        onRefresh={load}
        renderActions={(listing) => (
          <View style={styles.actions}>
            <Button
              title="Edytuj"
              onPress={() =>
                router.push({ pathname: "/listing/edit/[id]", params: { id: String(listing.id) } })
              }
            />
            <Button
              title={listing.status === "available" ? "Wstrzymaj" : "Aktywuj"}
              onPress={() => void toggleStatus(listing)}
            />
          </View>
        )}
      />
    </View>
  )
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  addButton: { padding: 12 },
  actions: { flexDirection: "row", gap: 12, marginTop: 8 },
})
