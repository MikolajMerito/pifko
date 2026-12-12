import { useFocusEffect } from "expo-router"
import { useCallback, useState } from "react"
import { Button, ScrollView, StyleSheet, Text, TextInput } from "react-native"

import { apiErrorMessage } from "@/lib/api"
import { getActivity, getProfile, saveProfile, type Activity, type Profile } from "@/lib/profile"
import { supabase } from "@/lib/supabase"

export default function ProfileScreen() {
  const [profile, setProfile] = useState<Profile | null>(null)
  const [activity, setActivity] = useState<Activity | null>(null)
  const [name, setName] = useState("")
  const [city, setCity] = useState("")
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState("")
  const [success, setSuccess] = useState("")

  const load = useCallback(async () => {
    setLoading(true)
    setError("")
    try {
      const [profileData, activityData] = await Promise.all([getProfile(), getActivity()])
      setProfile(profileData)
      setActivity(activityData)
      setName(profileData.name)
      setCity(profileData.city)
    } catch (cause) {
      setError(apiErrorMessage(cause, "Nie udało się pobrać profilu."))
    } finally {
      setLoading(false)
    }
  }, [])

  useFocusEffect(
    useCallback(() => {
      void load()
    }, [load]),
  )

  async function save() {
    setSaving(true)
    setError("")
    setSuccess("")
    try {
      await saveProfile({ name, city })
      setSuccess("Zapisano profil.")
      await load()
    } catch (cause) {
      setError(apiErrorMessage(cause, "Nie udało się zapisać profilu."))
    } finally {
      setSaving(false)
    }
  }

  return (
    <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
      <Text style={styles.heading}>Twój profil</Text>
      {loading ? <Text>Ładowanie…</Text> : null}

      <Text style={styles.label}>E-mail</Text>
      <Text>{profile?.email ?? "—"}</Text>

      <Text style={styles.label}>Imię</Text>
      <TextInput value={name} onChangeText={setName} placeholder="Twoje imię" style={styles.input} />

      <Text style={styles.label}>Miasto</Text>
      <TextInput value={city} onChangeText={setCity} placeholder="np. Gdańsk" style={styles.input} />

      <Text style={styles.label}>Ocena</Text>
      <Text>{Number(profile?.rating ?? 0).toFixed(1)}</Text>

      <Text style={styles.label}>Aktywność</Text>
      <Text>Oferty: {activity?.listings ?? 0}</Text>
      <Text>Rezerwacje: {activity?.reservations ?? 0}</Text>
      <Text>Odsłony ofert: {activity?.views ?? 0}</Text>

      {error ? <Text style={styles.error}>{error}</Text> : null}
      {success ? <Text style={styles.success}>{success}</Text> : null}

      <Button title="Zapisz" disabled={saving || loading} onPress={() => void save()} />
      <Button title="Wyloguj" onPress={() => void supabase.auth.signOut()} />
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  container: { padding: 16, gap: 8 },
  heading: { fontSize: 22, fontWeight: "600", marginBottom: 8 },
  label: { fontWeight: "600", marginTop: 12, color: "#666" },
  input: { borderWidth: 1, borderColor: "#ccc", borderRadius: 6, padding: 10 },
  error: { color: "#a00", marginVertical: 8 },
  success: { color: "#176b2c", marginVertical: 8 },
})
