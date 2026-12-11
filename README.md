# Recommendation app: team setup

## Once per person

1. Accept the Supabase invitation from your email within 24 hours (and the Qdrant Cloud one, if you got it).
2. Install Node.js 22 LTS, Git and OpenCode 2.x. Put Expo Go on your phone and create a free Expo account.
3. Clone the repository, then install dependencies: `npm --prefix backend install` and `npm --prefix app install`.
4. Copy `backend/.env.example` to `backend/.env` and `app/.env.example` to `app/.env`, then fill in the values. Supabase keys are under Project Settings, API Keys; the Qdrant URL and key come from the project owner through a private channel.
5. Start OpenCode in the repository root and sign in to the Supabase MCP once: `opencode mcp auth supabase`.
6. Log in to Expo in both places: `npx expo login` in the terminal and in the Expo Go app.

## Every day

- `npm --prefix backend run dev` starts the API.
- `npx expo start` inside `app/` shows the QR code for Expo Go.
- In OpenCode, ask the agent to run the `validate` skill before you commit, and use the `review` agent on your changes before merging.

## Team rules

- Never commit `.env` files or paste keys into chat. Share them privately.
- Database changes are new files in `supabase/migrations/`, applied by one person.
- After the catalog changes, one person runs `npm --prefix backend run sync`.
