import { useCallback, useEffect, useState } from "react"
import { Button, FlatList, RefreshControl, StyleSheet, Text, View } from "react-native"

import { cancelReservation, listMyReservations, reservationTitle, type Reservation } from "../lib/reservations"

const STATUS_LABEL: Record<Reservation["status"], string> = {
  pending: "Oczekuje",
  confirmed: "Potwierdzona",
  cancelled: "Anulowana",
}

export default function MyReservations() {
  const [reservations, setReservations] = useState<Reservation[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")

  const load = useCallback(async () => {
    setLoading(true)
    setError("")
    try {
      setReservations(await listMyReservations())
    } catch {
      setError("Nie udało się pobrać rezerwacji.")
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  async function cancel(id: number) {
    try {
      await cancelReservation(id)
      await load()
    } catch {
      setError("Nie udało się anulować rezerwacji.")
    }
  }

  return (
    <FlatList
      data={reservations}
      keyExtractor={(item) => String(item.id)}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={load} />}
      ListHeaderComponent={error ? <Text style={styles.error}>{error}</Text> : undefined}
      ListEmptyComponent={
        <Text style={styles.empty}>
          {loading ? "Ładowanie…" : "Nie masz jeszcze rezerwacji. Wybierz ofertę i zarezerwuj."}
        </Text>
      }
      renderItem={({ item }) => (
        <View style={styles.row}>
          <Text style={styles.title}>{reservationTitle(item)}</Text>
          <Text>
            {item.start_date} – {item.end_date}
          </Text>
          <Text>
            {item.price} zł · {STATUS_LABEL[item.status]}
          </Text>
          {item.status !== "cancelled" ? (
            <View style={styles.cancel}>
              <Button title="Anuluj" onPress={() => void cancel(item.id)} />
            </View>
          ) : null}
        </View>
      )}
    />
  )
}

const styles = StyleSheet.create({
  row: { padding: 12, borderBottomWidth: 1, borderColor: "#eee" },
  title: { fontWeight: "600", fontSize: 16 },
  cancel: { marginTop: 8, alignSelf: "flex-start" },
  error: { padding: 12, color: "#a00" },
  empty: { padding: 24, textAlign: "center", color: "#666" },
})
