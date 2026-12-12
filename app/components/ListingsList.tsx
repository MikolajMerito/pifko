import { FlatList, RefreshControl, StyleSheet, Text, View } from "react-native"

import type { ReactNode } from "react"

import type { Category, Listing } from "../lib/listings"
import ListingRow from "./ListingRow"

type Props = {
  listings: Listing[]
  categories: Category[]
  loading: boolean
  error: string
  header?: string
  emptyText: string
  onRefresh: () => void
  renderActions?: (listing: Listing) => ReactNode
  onSelect?: (listing: Listing) => void
}

// Shared list for marketplace and search results: loading, error and empty
// states live here so no screen forgets them.
export default function ListingsList({ listings, categories, loading, error, header, emptyText, onRefresh, renderActions, onSelect }: Props) {
  return (
    <FlatList
      data={listings}
      keyExtractor={(item) => String(item.id)}
      renderItem={({ item }) => (
        <ListingRow
          listing={item}
          categories={categories}
          actions={renderActions?.(item)}
          onPress={onSelect ? () => onSelect(item) : undefined}
        />
      )}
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
