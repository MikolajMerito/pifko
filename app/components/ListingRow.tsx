import { Pressable, StyleSheet, Text, View } from "react-native"

import type { ReactNode } from "react"

import { TYPE_LABEL, UNIT_LABEL, type Category, type Listing } from "../lib/listings"

type Props = {
  listing: Listing
  categories: Category[]
  actions?: ReactNode
  onPress?: () => void
}

export default function ListingRow({ listing, categories, actions, onPress }: Props) {
  const category = categories.find((entry) => entry.id === listing.category_id)

  const content = (
    <View style={styles.row}>
      <Text style={styles.title}>{listing.title}</Text>
      <Text style={styles.meta}>
        {TYPE_LABEL[listing.type]} · {category?.name ?? "Bez kategorii"} · {listing.city}
      </Text>
      <Text style={styles.price}>
        {listing.price} zł {UNIT_LABEL[listing.price_unit]}
      </Text>
      <Text style={styles.description} numberOfLines={2}>
        {listing.description}
      </Text>
      {listing.score != null ? (
        <Text style={styles.score}>podobieństwo {listing.score.toFixed(2)}</Text>
      ) : null}
      {actions}
    </View>
  )

  if (onPress) return <Pressable onPress={onPress}>{content}</Pressable>
  return content
}

const styles = StyleSheet.create({
  row: { padding: 12, borderBottomWidth: 1, borderColor: "#eee" },
  title: { fontWeight: "600", fontSize: 16 },
  meta: { color: "#666", marginTop: 2 },
  price: { fontWeight: "600", marginTop: 4 },
  description: { color: "#444", marginTop: 6 },
  score: { color: "#666", marginTop: 4, fontSize: 12 },
})
