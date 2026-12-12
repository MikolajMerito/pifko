import { useLocalSearchParams, useRouter } from "expo-router"
import { useEffect, useState } from "react"
import { StyleSheet, Text, View } from "react-native"

import ListingForm from "@/components/ListingForm"
import { apiErrorMessage } from "@/lib/api"
import { getListing, listCategories, type Category, type Listing } from "@/lib/listings"

export default function EditListingScreen() {
  const router = useRouter()
  const { id } = useLocalSearchParams<{ id: string }>()
  const listingId = Number(id)

  const [listing, setListing] = useState<Listing | null>(null)
  const [categories, setCategories] = useState<Category[]>([])
  const [error, setError] = useState("")
  const [loading, setLoading] = useState(true)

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

  if (loading) {
    return (
      <View style={styles.centered}>
        <Text>Ładowanie…</Text>
      </View>
    )
  }

  if (error || !listing) {
    return (
      <View style={styles.centered}>
        <Text style={styles.error}>{error || "Nie znaleziono oferty."}</Text>
      </View>
    )
  }

  return (
    <ListingForm
      categories={categories}
      initial={listing}
      onSaved={() => router.back()}
      onCancel={() => router.back()}
    />
  )
}

const styles = StyleSheet.create({
  centered: { flex: 1, alignItems: "center", justifyContent: "center", padding: 24 },
  error: { color: "#a00" },
})
