import { useCallback, useEffect, useState } from "react"

import ListingsList from "../components/ListingsList"
import { listCategories, listListings, type Category, type Listing } from "../lib/listings"

export default function Marketplace({ onSelect }: { onSelect: (listing: Listing) => void }) {
  const [listings, setListings] = useState<Listing[]>([])
  const [categories, setCategories] = useState<Category[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")

  const load = useCallback(async () => {
    setLoading(true)
    setError("")
    try {
      const [items, cats] = await Promise.all([listListings(), listCategories()])
      setListings(items)
      setCategories(cats)
    } catch {
      setError("Nie udało się pobrać ofert.")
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
      header="Dostępne przedmioty i usługi w Twojej okolicy"
      emptyText="Brak dostępnych ofert."
      onRefresh={load}
      onSelect={onSelect}
    />
  )
}
