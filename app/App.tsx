import { useEffect, useState } from "react"
import { Button, SafeAreaView, StyleSheet, Text, View } from "react-native"

import type { Session } from "@supabase/supabase-js"

import { supabase } from "./lib/supabase"
import Catalog from "./screens/Catalog"
import ForYou from "./screens/ForYou"
import Login from "./screens/Login"
import Search from "./screens/Search"

type Tab = "catalog" | "forYou" | "search"

export default function App() {
  const [session, setSession] = useState<Session | null>(null)
  const [ready, setReady] = useState(false)
  const [tab, setTab] = useState<Tab>("catalog")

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

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.tabs}>
        <Button title="Katalog" onPress={() => setTab("catalog")} />
        <Button title="Dla Ciebie" onPress={() => setTab("forYou")} />
        <Button title="Szukaj" onPress={() => setTab("search")} />
        <Button title="Wyloguj" onPress={() => void supabase.auth.signOut()} />
      </View>
      {tab === "catalog" ? <Catalog /> : tab === "forYou" ? <ForYou /> : <Search />}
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
