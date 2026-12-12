import { Pressable, StyleSheet, Text, View } from "react-native"

import type { ReactNode } from "react"

import { TYPE_LABEL, UNIT_LABEL, type Category, type Listing } from "../lib/listings"

type Props = {
  listing: Listing
  categories: Category[]
  actions?: ReactNode
  onPress?: () => void
}

function availabilityText(listing: Listing) {
  if (listing.available_from && listing.available_to) {
    return `Dostępne: ${listing.available_from} – ${listing.available_to}`
  }
  if (listing.available_from) return `Dostępne od ${listing.available_from}`
  if (listing.available_to) return `Dostępne do ${listing.available_to}`
  return null
}

export default function ListingRow({ listing, categories, actions, onPress }: Props) {
  const category = categories.find((entry) => entry.id === listing.category_id)
  const availability = availabilityText(listing)

  const content = (
    <View style={styles.row}>
      <Text style={styles.title}>{listing.title}</Text>
      <Text style={styles.meta}>
        {TYPE_LABEL[listing.type]} · {category?.name ?? "Bez kategorii"} · {listing.city}
      </Text>
      <Text style={styles.price}>
        {listing.price} zł {UNIT_LABEL[listing.price_unit]}
        {listing.status !== "available" ? " · wstrzymana" : ""}
      </Text>
      <Text style={styles.description} numberOfLines={2}>
        {listing.description}
      </Text>
      {availability ? <Text style={styles.availability}>{availability}</Text> : null}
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
  availability: { color: "#666", marginTop: 4, fontSize: 12 },
  score: { color: "#666", marginTop: 4, fontSize: 12 },
})
