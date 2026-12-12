import { Tabs } from "expo-router"

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: "#0a7ea4",
        tabBarInactiveTintColor: "#666",
        tabBarLabelStyle: { fontSize: 11 },
        tabBarHideOnKeyboard: true,
        headerTitleAlign: "center",
      }}
    >
      <Tabs.Screen name="index" options={{ title: "Odkrywaj" }} />
      <Tabs.Screen name="search" options={{ title: "Szukaj" }} />
      <Tabs.Screen name="mine" options={{ title: "Moje oferty" }} />
      <Tabs.Screen name="reservations" options={{ title: "Rezerwacje" }} />
      <Tabs.Screen name="profile" options={{ title: "Profil" }} />
    </Tabs>
  )
}
