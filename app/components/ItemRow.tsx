import { useState } from "react"
import { Button, StyleSheet, Text, View } from "react-native"

import type { Item } from "../lib/api"

type Props = {
  item: Item
  onRate: (id: number, value: 1 | -1) => void
}

export default function ItemRow({ item, onRate }: Props) {
  const [busy, setBusy] = useState(false)

  async function handle(value: 1 | -1) {
    setBusy(true)
    try {
      await Promise.resolve(onRate(item.id, value))
    } finally {
      setBusy(false)
    }
  }

  return (
    <View style={styles.row}>
      <Text style={styles.title}>{item.title}</Text>
      <Text style={styles.meta}>
        {item.category}
        {item.year ? ` · ${item.year}` : ""}
        {item.score != null ? ` · podobieństwo ${item.score.toFixed(2)}` : ""}
      </Text>
      {item.description ? (
        <Text style={styles.description} numberOfLines={2}>
          {item.description}
        </Text>
      ) : null}
      <View style={styles.buttons}>
        <Button title="Lubię" disabled={busy} onPress={() => void handle(1)} />
        <Button title="Nie lubię" disabled={busy} onPress={() => void handle(-1)} />
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  row: { padding: 12, borderBottomWidth: 1, borderColor: "#eee" },
  title: { fontWeight: "600", fontSize: 16 },
  meta: { color: "#666", marginTop: 2 },
  description: { color: "#444", marginTop: 6 },
  buttons: { flexDirection: "row", gap: 12, marginTop: 8 },
})
