---
name: validate
description: Run the backend and app checks (syntax, types, lint, tests) and summarize which passed and which failed. Use before saying a task is done.
---

# Validate

From the project root, run:

1. `npm --prefix backend run check`
2. `npm --prefix backend test` (only if `backend/package.json` has a `test` script)
3. `npm --prefix app run typecheck`
4. `npm --prefix app run lint`

Summarize which checks passed and which failed. Report failures before proposing fixes.
Do not start servers, run `sync` or touch the database to validate.

## Scripts these commands expect

If a script is missing, tell the person and offer to add it.

`backend/package.json`:

```json
"scripts": {
  "dev": "node --watch --env-file=.env src/server.js",
  "sync": "node --env-file=.env src/sync.js",
  "check": "node --check src/server.js && node --check src/sync.js && node --check src/clients.js",
  "test": "node --test"
}
```

`app/package.json`:

```json
"scripts": {
  "typecheck": "tsc --noEmit",
  "lint": "expo lint"
}
```

The first `expo lint` run sets up ESLint and may ask questions, so a person should run `npx expo lint` once inside `app/` before you use this skill.
