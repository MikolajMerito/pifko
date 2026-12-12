import { useCallback, useEffect, useState } from "react"
import { Button, StyleSheet, View } from "react-native"

import ListingForm from "../components/ListingForm"
import ListingsList from "../components/ListingsList"
import {
  listCategories,
  listMyListings,
  updateListing,
  type Category,
  type Listing,
} from "../lib/listings"

export default function MyListings() {
  const [listings, setListings] = useState<Listing[]>([])
  const [categories, setCategories] = useState<Category[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [creating, setCreating] = useState(false)
  const [editing, setEditing] = useState<Listing | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError("")
    try {
      const [items, cats] = await Promise.all([listMyListings(), listCategories()])
      setListings(items)
      setCategories(cats)
    } catch {
      setError("Nie udało się pobrać Twoich ofert.")
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  function closeForm() {
    setCreating(false)
    setEditing(null)
  }

  if (creating || editing) {
    return (
      <ListingForm
        categories={categories}
        initial={editing ?? undefined}
        onSaved={() => {
          closeForm()
          void load()
        }}
        onCancel={closeForm}
      />
    )
  }

  async function toggleStatus(listing: Listing) {
    try {
      await updateListing(listing.id, {
        status: listing.status === "available" ? "unavailable" : "available",
      })
      await load()
    } catch {
      setError("Nie udało się zmienić statusu oferty.")
    }
  }

  return (
    <View style={styles.container}>
      <View style={styles.addButton}>
        <Button title="Dodaj ofertę" onPress={() => setCreating(true)} />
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
            <Button title="Edytuj" onPress={() => setEditing(listing)} />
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
