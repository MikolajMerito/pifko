// Verifies the Supabase access token the app sends and attaches the user to the
// request. The Supabase client is injected, so this can be tested with a fake
// and never needs a real token.
//
// Errors are stable codes, not sentences: the app decides how to say them in
// Polish.

export function createRequireUser(supabase) {
  return async function requireUser(req, res, next) {
    const header = req.get("authorization") ?? ""
    const match = /^Bearer (\S+)$/i.exec(header.trim())

    if (!match) {
      res.status(401).json({ error: "missing_token" })
      return
    }

    try {
      const { data, error } = await supabase.auth.getUser(match[1])

      if (error || !data?.user) {
        res.status(401).json({ error: "invalid_token" })
        return
      }

      req.user = data.user
      next()
    } catch (cause) {
      next(cause)
    }
  }
}
