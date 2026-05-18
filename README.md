# Rummy Scorer

A colorful PWA to track Rummy game scores across laptop, tablet, and mobile.

## Stack
- React 18 + Vite
- React Router
- Supabase (Auth + Postgres + Storage) — email/password + Google sign-in
- `vite-plugin-pwa` for installable PWA + offline shell

## Features
- **Landing**: Sign in & start, start as guest, or join an existing game by 5-digit code.
- **Dashboard**: Leaderboard (sorted ascending by score, leader highlighted) + Score Sheet table. Add/edit rounds via a popup with quick buttons (Pack 20 / Middle 40 / Full 80 / Winner 0) and free numeric input. One winner per round. Players with totals over 240 are struck out and eliminated from future rounds.
- **Old Games**: All completed games for the logged-in user, opening into a read-only score sheet with the winner crowned.
- **My Account**: Profile + password change, plus a per-user player roster with photos.
- Guest mode keeps a single game in `sessionStorage` (cleared when the tab closes), matching the spec.
- After 24 hours an active game prompts the leader to finish (no auto-complete).

## Setup

```bash
npm install
```

### Configure Supabase

1. Create a project at https://supabase.com.
2. In **SQL editor**, paste the contents of `supabase/schema.sql` and run it.
3. In **Storage**, create a public bucket called `player-photos`.
4. In **Authentication > Providers**, enable **Email** and **Google** (add OAuth credentials).
5. Copy `.env.example` to `.env` and fill in:

```
VITE_SUPABASE_URL=https://YOUR-PROJECT.supabase.co
VITE_SUPABASE_ANON_KEY=eyJhbGciOi...
```

### Run

```bash
npm run dev
```

Open http://localhost:5173.

### Build

```bash
npm run build
npm run preview
```

## Notes
- Guest mode does not require Supabase to be configured — you can play locally with no backend.
- The 5-digit game code is generated client-side and stored on the `games` row; the DB enforces uniqueness.
- Eliminations are recomputed every time a round is added or edited.
