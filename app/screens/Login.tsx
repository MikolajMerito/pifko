import { useState } from "react"
import { Button, SafeAreaView, StyleSheet, Text, TextInput, View } from "react-native"

import { supabase } from "../lib/supabase"

// Supabase answers in English; the app speaks Polish.
function authMessage(raw: string): string {
  if (raw.includes("Invalid login credentials")) return "Błędny e-mail lub hasło."
  if (raw.includes("User already registered")) return "Ten adres e-mail jest już zajęty."
  if (raw.includes("Email not confirmed")) return "Potwierdź adres e-mail."
  if (raw.includes("at least 6 characters")) return "Hasło musi mieć co najmniej 6 znaków."
  return "Nie udało się zalogować. Spróbuj ponownie."
}

export default function Login() {
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [message, setMessage] = useState("")
  const [busy, setBusy] = useState(false)

  async function submit(mode: "signIn" | "signUp") {
    setBusy(true)
    setMessage("")
    try {
      const { error } =
        mode === "signIn"
          ? await supabase.auth.signInWithPassword({ email, password })
          : await supabase.auth.signUp({ email, password })

      if (error) setMessage(authMessage(error.message))
    } catch {
      setMessage("Nie udało się połączyć z serwerem.")
    } finally {
      setBusy(false)
    }
  }

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.form}>
        <Text style={styles.title}>Filmowe rekomendacje</Text>
        <TextInput
          placeholder="e-mail"
          autoCapitalize="none"
          keyboardType="email-address"
          value={email}
          onChangeText={setEmail}
          style={styles.input}
        />
        <TextInput
          placeholder="hasło"
          secureTextEntry
          value={password}
          onChangeText={setPassword}
          style={styles.input}
        />
        <Button title="Zaloguj" disabled={busy} onPress={() => void submit("signIn")} />
        <Button title="Załóż konto" disabled={busy} onPress={() => void submit("signUp")} />
        {message ? <Text style={styles.message}>{message}</Text> : null}
      </View>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  container: { flex: 1, justifyContent: "center" },
  form: { padding: 24, gap: 12 },
  title: { fontSize: 22, fontWeight: "600", marginBottom: 12, textAlign: "center" },
  input: { borderWidth: 1, borderColor: "#ccc", borderRadius: 6, padding: 10 },
  message: { color: "#a00", marginTop: 8 },
})
