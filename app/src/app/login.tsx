import { useState } from "react"
import { Button, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, TextInput, View } from "react-native"
import { SafeAreaView } from "react-native-safe-area-context"

import { supabase } from "@/lib/supabase"

// Supabase answers in English; the app speaks Polish.
function authMessage(raw: string): string {
  if (raw.includes("Invalid login credentials")) return "Błędny e-mail lub hasło."
  if (raw.includes("User already registered")) return "Ten adres e-mail jest już zajęty."
  if (raw.includes("Email not confirmed")) return "Potwierdź adres e-mail."
  if (raw.includes("at least 6 characters")) return "Hasło musi mieć co najmniej 6 znaków."
  return "Nie udało się zalogować. Spróbuj ponownie."
}

export default function LoginScreen() {
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [message, setMessage] = useState("")
  const [busy, setBusy] = useState(false)

  async function submit(mode: "signIn" | "signUp") {
    setBusy(true)
    setMessage("")
    try {
      const { data, error } =
        mode === "signIn"
          ? await supabase.auth.signInWithPassword({ email: email.trim(), password })
          : await supabase.auth.signUp({ email: email.trim(), password })

      if (error) setMessage(authMessage(error.message))
      // With "Confirm email" enabled Supabase returns no session and the user
      // must click the link before signing in.
      else if (mode === "signUp" && !data.session) {
        setMessage("Sprawdź skrzynkę i potwierdź adres e-mail, aby się zalogować.")
      }
    } catch {
      setMessage("Nie udało się połączyć z serwerem.")
    } finally {
      setBusy(false)
    }
  }

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
          <Text style={styles.title}>Gaming_cos</Text>
          <Text style={styles.subtitle}>Wypożyczaj i wynajmuj rzeczy oraz usługi gamingo.</Text>

          <TextInput
            placeholder="e-mail"
            autoCapitalize="none"
            autoCorrect={false}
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
            onSubmitEditing={() => void submit("signIn")}
          />
          <View style={styles.actions}>
            <Button title="Zaloguj" disabled={busy} onPress={() => void submit("signIn")} />
            <Button title="Załóż konto" disabled={busy} onPress={() => void submit("signUp")} />
          </View>
          {message ? <Text style={styles.error}>{message}</Text> : null}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: "#fff" },
  flex: { flex: 1 },
  container: { flexGrow: 1, justifyContent: "center", padding: 24, gap: 12 },
  title: { fontSize: 30, fontWeight: "700", textAlign: "center" },
  subtitle: { color: "#666", textAlign: "center", marginBottom: 16 },
  input: { borderWidth: 1, borderColor: "#ccc", borderRadius: 8, padding: 12, fontSize: 16 },
  actions: { gap: 8, marginTop: 4 },
  error: { color: "#a00", marginTop: 8 },
})
