import { useFocusEffect } from "expo-router"
import { useCallback, useState } from "react"
import { Alert, Button, FlatList, RefreshControl, StyleSheet, Text, View } from "react-native"

import { apiErrorMessage } from "@/lib/api"
import { cancelReservation, listMyReservations, reservationTitle, type Reservation } from "@/lib/reservations"

const STATUS_LABEL: Record<Reservation["status"], string> = {
  pending: "Oczekuje",
  confirmed: "Potwierdzona",
  cancelled: "Anulowana",
}

export default function ReservationsScreen() {
  const [reservations, setReservations] = useState<Reservation[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")

  const load = useCallback(async () => {
    setLoading(true)
    setError("")
    try {
      setReservations(await listMyReservations())
    } catch (cause) {
      setError(apiErrorMessage(cause, "Nie udało się pobrać rezerwacji."))
    } finally {
      setLoading(false)
    }
  }, [])

  useFocusEffect(
    useCallback(() => {
      void load()
    }, [load]),
  )

  async function cancel(id: number) {
    setError("")
    try {
      await cancelReservation(id)
      await load()
    } catch (cause) {
      setError(apiErrorMessage(cause, "Nie udało się anulować rezerwacji."))
    }
  }

  function askToCancel(id: number) {
    Alert.alert("Anulować rezerwację?", "Tej operacji nie można cofnąć.", [
      { text: "Nie", style: "cancel" },
      { text: "Anuluj rezerwację", style: "destructive", onPress: () => void cancel(id) },
    ])
  }

  return (
    <FlatList
      data={reservations}
      keyExtractor={(item) => String(item.id)}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={load} />}
      ListHeaderComponent={error ? <Text style={styles.error}>{error}</Text> : undefined}
      ListEmptyComponent={
        <Text style={styles.empty}>
          {loading
            ? "Ładowanie…"
            : "Nie masz jeszcze rezerwacji. Wybierz ofertę i zarezerwuj ją na wybrane daty."}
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
              <Button title="Anuluj" onPress={() => askToCancel(item.id)} />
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
