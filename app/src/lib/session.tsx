import { createContext, useContext, useEffect, useState, type PropsWithChildren } from "react"

import type { Session } from "@supabase/supabase-js"

import { supabase } from "./supabase"

type SessionState = {
  session: Session | null
  ready: boolean
}

const SessionContext = createContext<SessionState | null>(null)

// One auth subscription for the whole app. The root layout uses it to decide
// between the login screen and the tabs.
export function SessionProvider({ children }: PropsWithChildren) {
  const [session, setSession] = useState<Session | null>(null)
  const [ready, setReady] = useState(false)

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

  return <SessionContext.Provider value={{ session, ready }}>{children}</SessionContext.Provider>
}

export function useSession(): SessionState {
  const value = useContext(SessionContext)
  if (!value) throw new Error("useSession must be used inside SessionProvider")
  return value
}
