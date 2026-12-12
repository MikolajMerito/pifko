import { useEffect, useState } from "react"
import { Button, SafeAreaView, StyleSheet, Text, View } from "react-native"

import type { Session } from "@supabase/supabase-js"

import { supabase } from "./lib/supabase"
import type { Listing } from "./lib/listings"
import ListingDetails from "./screens/ListingDetails"
import ForYouListings from "./screens/ForYouListings"
import Login from "./screens/Login"
import Marketplace from "./screens/Marketplace"
import MyListings from "./screens/MyListings"
import MyReservations from "./screens/MyReservations"
import ProfileScreen from "./screens/ProfileScreen"
import SearchListings from "./screens/SearchListings"

type Tab = "marketplace" | "search" | "mine" | "forYou" | "reservations" | "profile"

export default function App() {
  const [session, setSession] = useState<Session | null>(null)
  const [ready, setReady] = useState(false)
  const [tab, setTab] = useState<Tab>("marketplace")
  const [selected, setSelected] = useState<Listing | null>(null)

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session)
      setReady(true)
    })

    const { data } = supabase.auth.onAuthStateChange((_event, next) => {
      setSession(next)
    })
    return () => data.subscription.unsubscribe()
  }, [])

  if (!ready) {
    return (
      <SafeAreaView style={styles.centered}>
        <Text>Ładowanie…</Text>
      </SafeAreaView>
    )
  }

  if (!session) return <Login />

  if (selected) {
    return <ListingDetails listing={selected} onBack={() => setSelected(null)} />
  }

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.tabs}>
        <Button title="Oferty" onPress={() => setTab("marketplace")} />
        <Button title="Szukaj" onPress={() => setTab("search")} />
        <Button title="Dla Ciebie" onPress={() => setTab("forYou")} />
        <Button title="Moje oferty" onPress={() => setTab("mine")} />
        <Button title="Rezerwacje" onPress={() => setTab("reservations")} />
        <Button title="Profil" onPress={() => setTab("profile")} />
        <Button title="Wyloguj" onPress={() => void supabase.auth.signOut()} />
      </View>
      {tab === "marketplace" ? (
        <Marketplace onSelect={setSelected} />
      ) : tab === "search" ? (
        <SearchListings onSelect={setSelected} />
      ) : tab === "forYou" ? (
        <ForYouListings onSelect={setSelected} />
      ) : tab === "reservations" ? (
        <MyReservations />
      ) : tab === "profile" ? (
        <ProfileScreen />
      ) : (
        <MyListings />
      )}
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  centered: { flex: 1, alignItems: "center", justifyContent: "center" },
  tabs: {
    flexDirection: "row",
    justifyContent: "space-around",
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderColor: "#ddd",
  },
})
