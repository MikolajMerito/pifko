import { useRouter } from "expo-router"
import { useEffect, useState } from "react"
import { StyleSheet, Text, View } from "react-native"

import ListingForm from "@/components/ListingForm"
import { apiErrorMessage } from "@/lib/api"
import { listCategories, type Category } from "@/lib/listings"

export default function NewListingScreen() {
  const router = useRouter()
  const [categories, setCategories] = useState<Category[]>([])
  const [error, setError] = useState("")

  useEffect(() => {
    listCategories()
      .then(setCategories)
      .catch((cause) => setError(apiErrorMessage(cause, "Nie udało się pobrać kategorii.")))
  }, [])

  if (error) {
    return (
      <View style={styles.centered}>
        <Text style={styles.error}>{error}</Text>
      </View>
    )
  }

  if (categories.length === 0) {
    return (
      <View style={styles.centered}>
        <Text>Ładowanie…</Text>
      </View>
    )
  }

  return (
    <ListingForm
      categories={categories}
      onSaved={() => router.back()}
      onCancel={() => router.back()}
    />
  )
}

const styles = StyleSheet.create({
  centered: { flex: 1, alignItems: "center", justifyContent: "center", padding: 24 },
  error: { color: "#a00" },
})
