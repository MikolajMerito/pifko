import { useCallback, useEffect, useState } from "react"

import ItemList from "../components/ItemList"
import { api, rate, type Item } from "../lib/api"

export default function ForYou() {
  const [items, setItems] = useState<Item[]>([])
  const [source, setSource] = useState("")
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")

  const load = useCallback(async () => {
    setLoading(true)
    setError("")
    try {
      const data = await api<{ source: string; items: Item[] }>("/recommendations")
      setItems(data.items)
      setSource(data.source)
    } catch {
      setError("Nie udało się pobrać rekomendacji. Sprawdź, czy API działa.")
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
      // A new like or dislike changes what the API should recommend next.
      await load()
    } catch {
      setError("Nie udało się zapisać oceny.")
    }
  }

  return (
    <ItemList
      items={items}
      loading={loading}
      error={error}
      header={source ? (source === "qdrant" ? "Dopasowane do Twoich ocen" : "Popularne na start") : undefined}
      emptyText="Polub kilka filmów w katalogu, aby zobaczyć rekomendacje."
      onRefresh={load}
      onRate={handleRate}
    />
  )
}
