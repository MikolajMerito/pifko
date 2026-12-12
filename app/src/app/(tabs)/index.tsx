import { useFocusEffect, useRouter } from "expo-router"
import { useCallback, useState } from "react"
import { Pressable, StyleSheet, Text, View } from "react-native"

import ListingsList from "@/components/ListingsList"
import { apiErrorMessage } from "@/lib/api"
import {
  listCategories,
  listListings,
  listRecommendations,
  type Category,
  type Listing,
} from "@/lib/listings"

type Mode = "recommended" | "all"

export default function DiscoverScreen() {
  const router = useRouter()
  const [mode, setMode] = useState<Mode>("recommended")
  const [listings, setListings] = useState<Listing[]>([])
  const [categories, setCategories] = useState<Category[]>([])
  const [source, setSource] = useState("")
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")

  const load = useCallback(async () => {
    setLoading(true)
    setError("")
    try {
      const [catalog, cats] = await Promise.all([
        mode === "recommended" ? listRecommendations() : listListings(),
        listCategories(),
      ])
      if (Array.isArray(catalog)) {
        setListings(catalog)
        setSource("all")
      } else {
        setListings(catalog.items)
        setSource(catalog.source)
      }
      setCategories(cats)
    } catch (cause) {
      setError(apiErrorMessage(cause, "Nie udało się pobrać ofert. Sprawdź, czy API działa."))
    } finally {
      setLoading(false)
    }
  }, [mode])

  useFocusEffect(
    useCallback(() => {
      void load()
    }, [load]),
  )

  const header =
    mode === "all"
      ? "Wszystkie dostępne oferty"
      : source === "qdrant"
        ? "Na podstawie Twojej aktywności"
        : source === "popular"
          ? "Popularne na start — obejrzyj kilka ofert, aby dostać własne rekomendacje"
          : undefined

  const emptyText =
    mode === "all"
      ? "Brak dostępnych ofert."
      : "Brak rekomendacji. Obejrzyj kilka ofert i odśwież listę."

  return (
    <View style={styles.container}>
      <View style={styles.switch}>
        <Pressable
          style={[styles.choice, mode === "recommended" && styles.activeChoice]}
          onPress={() => setMode("recommended")}
        >
          <Text style={mode === "recommended" ? styles.activeText : styles.choiceText}>Dla Ciebie</Text>
        </Pressable>
        <Pressable
          style={[styles.choice, mode === "all" && styles.activeChoice]}
          onPress={() => setMode("all")}
        >
          <Text style={mode === "all" ? styles.activeText : styles.choiceText}>Wszystkie</Text>
        </Pressable>
      </View>

      <ListingsList
        listings={listings}
        categories={categories}
        loading={loading}
        error={error}
        header={header}
        emptyText={emptyText}
        onRefresh={load}
        onSelect={(listing) => router.push(`/listing/${listing.id}`)}
      />
    </View>
  )
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  switch: { flexDirection: "row", padding: 12, gap: 8 },
  choice: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#ccc",
    alignItems: "center",
  },
  activeChoice: { backgroundColor: "#0a7ea4", borderColor: "#0a7ea4" },
  choiceText: { color: "#333" },
  activeText: { color: "#fff", fontWeight: "600" },
})
