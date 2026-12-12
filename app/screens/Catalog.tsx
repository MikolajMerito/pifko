import { useCallback, useEffect, useState } from "react"

import ItemList from "../components/ItemList"
import { listItems, rate, type Item } from "../lib/api"

export default function Catalog() {
  const [items, setItems] = useState<Item[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")

  const load = useCallback(async () => {
    setLoading(true)
    setError("")
    try {
      setItems(await listItems())
    } catch {
      setError("Nie udało się pobrać katalogu.")
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  async function handleRate(id: number, value: 1 | -1) {
    try {
      await rate(id, value)
    } catch {
      setError("Nie udało się zapisać oceny. Spróbuj ponownie.")
    }
  }

  return (
    <ItemList
      items={items}
      loading={loading}
      error={error}
      header="Oceń kilka filmów, aby dostać rekomendacje"
      emptyText="Katalog jest pusty."
      onRefresh={load}
      onRate={handleRate}
    />
  )
}
