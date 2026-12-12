import { FlatList, RefreshControl, StyleSheet, Text, View } from "react-native"

import type { Item } from "../lib/api"
import ItemRow from "./ItemRow"

type Props = {
  items: Item[]
  loading: boolean
  error: string
  header?: string
  emptyText: string
  onRefresh: () => void
  onRate: (id: number, value: 1 | -1) => Promise<void>
}

// Shared list for the catalog and for recommendations: loading, error and empty
// states live here so neither screen can forget them.
export default function ItemList({ items, loading, error, header, emptyText, onRefresh, onRate }: Props) {
  return (
    <FlatList
      data={items}
      keyExtractor={(item) => String(item.id)}
      renderItem={({ item }) => <ItemRow item={item} onRate={onRate} />}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={onRefresh} />}
      ListHeaderComponent={
        <View>
          {header ? <Text style={styles.header}>{header}</Text> : null}
          {error ? <Text style={styles.error}>{error}</Text> : null}
        </View>
      }
      ListEmptyComponent={
        <Text style={styles.empty}>{loading ? "Ładowanie…" : error ? "Brak danych." : emptyText}</Text>
      }
    />
  )
}

const styles = StyleSheet.create({
  header: { padding: 12, color: "#666" },
  error: { padding: 12, color: "#a00" },
  empty: { padding: 24, textAlign: "center", color: "#666" },
})
