import { useCallback, useEffect, useState } from "react"

import ListingsList from "../components/ListingsList"
import { listCategories, listRecommendations, type Category, type Listing } from "../lib/listings"

export default function ForYouListings({ onSelect }: { onSelect: (listing: Listing) => void }) {
  const [listings, setListings] = useState<Listing[]>([])
  const [categories, setCategories] = useState<Category[]>([])
  const [source, setSource] = useState("")
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")

  const load = useCallback(async () => {
    setLoading(true)
    setError("")
    try {
      const [result, cats] = await Promise.all([listRecommendations(), listCategories()])
      setListings(result.items)
      setSource(result.source)
      setCategories(cats)
    } catch {
      setError("Nie udało się pobrać rekomendacji. Sprawdź, czy API działa.")
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  return (
    <ListingsList
      listings={listings}
      categories={categories}
      loading={loading}
      error={error}
      header={source ? (source === "qdrant" ? "Na podstawie Twojej aktywności" : "Popularne na start") : undefined}
      emptyText="Otwórz kilka ofert, aby dostać rekomendacje."
      onRefresh={load}
      onSelect={onSelect}
    />
  )
}
