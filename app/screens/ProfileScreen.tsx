import { useCallback, useEffect, useState } from "react"
import { Button, ScrollView, StyleSheet, Text, TextInput } from "react-native"

import { getActivity, getProfile, saveProfile, type Activity, type Profile } from "../lib/profile"

export default function ProfileScreen() {
  const [profile, setProfile] = useState<Profile | null>(null)
  const [activity, setActivity] = useState<Activity | null>(null)
  const [name, setName] = useState("")
  const [city, setCity] = useState("")
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState("")

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const [profileData, activityData] = await Promise.all([getProfile(), getActivity()])
      setProfile(profileData)
      setActivity(activityData)
      setName(profileData.name)
      setCity(profileData.city)
    } catch {
      setMessage("Nie udało się pobrać profilu.")
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  async function save() {
    setSaving(true)
    setMessage("")
    try {
      await saveProfile({ name, city })
      setMessage("Zapisano profil.")
    } catch {
      setMessage("Nie udało się zapisać profilu.")
    } finally {
      setSaving(false)
    }
  }

  return (
    <ScrollView contentContainerStyle={styles.container}>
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
      <Text>Otwarte oferty: {activity?.views ?? 0}</Text>

      {message ? <Text style={styles.message}>{message}</Text> : null}
      <Button title="Zapisz" disabled={saving || loading} onPress={() => void save()} />
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  container: { padding: 16, gap: 8 },
  heading: { fontSize: 22, fontWeight: "600", marginBottom: 8 },
  label: { fontWeight: "600", marginTop: 12, color: "#666" },
  input: { borderWidth: 1, borderColor: "#ccc", borderRadius: 6, padding: 10 },
  message: { color: "#a00", marginVertical: 8 },
})
