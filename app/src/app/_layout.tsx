import { Stack } from "expo-router"
import { StatusBar } from "expo-status-bar"
import { StyleSheet, Text, View } from "react-native"
import { SafeAreaProvider } from "react-native-safe-area-context"

import { SessionProvider, useSession } from "@/lib/session"

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <SessionProvider>
        <StatusBar style="dark" />
        <RootNavigator />
      </SessionProvider>
    </SafeAreaProvider>
  )
}

function RootNavigator() {
  const { session, ready } = useSession()

  // Keeping the navigator unmounted until the stored session is known avoids a
  // flash of the login screen for an already signed-in user.
  if (!ready) {
    return (
      <View style={styles.centered}>
        <Text>Ładowanie…</Text>
      </View>
    )
  }

  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Protected guard={!!session}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="listing/[id]" options={{ headerShown: true, title: "Oferta" }} />
        <Stack.Screen name="listing/new" options={{ headerShown: true, title: "Nowa oferta" }} />
        <Stack.Screen name="listing/edit/[id]" options={{ headerShown: true, title: "Edytuj ofertę" }} />
      </Stack.Protected>

      <Stack.Protected guard={!session}>
        <Stack.Screen name="login" />
      </Stack.Protected>
    </Stack>
  )
}

const styles = StyleSheet.create({
  centered: { flex: 1, alignItems: "center", justifyContent: "center" },
})
