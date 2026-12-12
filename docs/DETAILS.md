# study with me: the details

The technical notes behind the cozy front page. For the quick tour, see the [README](../README.md).

## Spotify setup (optional)

1. Create an app at <https://developer.spotify.com/dashboard> and tick **Web API**.
2. Add the redirect URI `http://127.0.0.1:8787/api/spotify/callback` exactly
   (Spotify doesn't accept `localhost` here; a loopback IP is fine over http).
3. Put the app's client ID in `.env` as `SPOTIFY_CLIENT_ID`. No secret is
   needed: linking uses PKCE.
4. While the app is in Spotify's development mode, its owner needs Spotify
   Premium, and only accounts added under **User Management** (at most five)
   can connect.

Tracks play in full only for people signed in to Spotify in the same browser;
otherwise the player plays 30-second previews. On Vercel the redirect URI is
`https://<your-vercel-domain>/api/spotify/callback` (worked out automatically);
register that one with Spotify. Anywhere else, set `SPOTIFY_REDIRECT_URI`.

## Deploying on Vercel (free)

The page is a static Vite build, and the whole API runs as one Vercel function
(`api/index.ts`, which calls the same `server/app.ts` used locally). `vercel.json`
sends every `/api/*` request to that function and adds the security headers.

Vercel functions can't keep files, so the database lives on
[Turso](https://turso.tech) (hosted SQLite, free tier) instead of `data/`:

1. Create a Turso database and an auth token for it.
2. In the Vercel project, under **Settings → Environment Variables**, add
   `TURSO_DATABASE_URL` (the `libsql://...` address) and `TURSO_AUTH_TOKEN`,
   plus `GROQ_API_KEY` or `GEMINI_API_KEY` for the study buddy and, optionally,
   `SPOTIFY_CLIENT_ID`.
3. Redeploy. The tables are created on the first request.

To bring the accounts from your own machine's `data/studywme.db` online, run
`node scripts/copy-to-turso.ts --dry-run` with `TURSO_DATABASE_URL` and
`TURSO_AUTH_TOKEN` set in your shell, then run it again without `--dry-run`. It
skips any email that already exists online.

Rate limits and half-finished Spotify links are stored in the database too,
because each request may run in a fresh process. Expired rows are swept out
by a small share of requests, so no scheduled job is needed.

## Running your own server

`npm run build`, then `npm start`. One process serves the app and the API on
`PORT` (default 8787) and marks the session cookie `Secure`, so put it behind
HTTPS. Without `TURSO_DATABASE_URL` it uses the SQLite file in `data/`.

## Where things live

| Path | What it is |
| --- | --- |
| `server/app.ts` | The API: routes, origin check, rate limits, data validation |
| `server/index.ts` | Local/self-hosted server: runs `app.ts` and serves `dist/` |
| `api/index.ts` | The same API as a Vercel function |
| `server/auth.ts` | Sign-up/in, scrypt password hashing, session cookies |
| `server/db.ts` | Schema and queries: Turso in the cloud, or `data/studywme.db` locally |
| `server/ai.ts` | Groq and Gemini calls: study-buddy chat and flashcard generation |
| `server/spotify.ts` | Spotify linking (PKCE), token refresh, listing playlists |
| `src/scenes/` | The six wallpapers, hand-built as animated SVG |
| `src/components/` | Login, desk, techniques, logbook, task list, buddy, settings, shortcuts, modal |
| `src/lib/` | Pure helpers: Leitner boxes and card parsing (`cards.ts`), study log math (`log.ts`) |
| `src/services/` | API client, auth, batched saving, AI, notifications, Web Audio sounds |
| `src/state/` | Session (user, prefs, saved data), desk data (cards, log, tasks), buddy chat, toasts |
| `src/styles/` | Tokens and base, scenes, desk, techniques, login, addons, cozy (lamplight, grain, cat, focus dimming) |

## API

| Route | What it does |
| --- | --- |
| `GET /api/session` | Current user, all their saved data, and which AI providers have a key |
| `POST /api/signup`, `POST /api/signin` | Start a session (HttpOnly cookie) |
| `POST /api/signout` | End the session |
| `PATCH /api/me` | Change display name |
| `POST /api/password` | Change password (signs out other devices) |
| `POST /api/account/delete` | Delete the account and all its data (password required) |
| `GET /api/export` | Download everything as JSON |
| `PUT /api/data` | Save any of `prefs`, `log`, `tasks`, `cards`, `feynman`, `chat`, `pomodoroTask`, `playlists` |
| `POST /api/chat` | Ask the buddy; the server adds the key and the system prompt |
| `POST /api/cards/generate` | Turn pasted notes into draft flashcards (JSON mode) |
| `POST /api/spotify/connect` | Start linking Spotify; returns the Spotify consent URL |
| `GET /api/spotify/callback` | Where Spotify sends the browser back; stores the tokens |
| `GET /api/spotify/playlists` | The linked account's playlists |
| `POST /api/spotify/disconnect` | Forget the linked Spotify account |

## How it's kept safe

- Passwords are hashed with scrypt; sign-in gives the same answer and takes the
  same time whether the email exists or not.
- Session tokens are random, stored only as SHA-256 hashes, and sent as an
  HttpOnly, SameSite=Lax cookie.
- Writes must be JSON and come from the same origin, which blocks cross-site
  form posts.
- Sign-in, sign-up, chat, card generation and password re-entry are rate-limited.
  Sign-up allows 30 accounts an hour per network, so a whole class on one school
  connection can join at once.
  Saved data is checked by kind and size.
- Changing your password signs out every other device. An expired session sends
  you back to sign in instead of failing silently.
- AI keys stay on the server (`.env` locally, Vercel's environment variables
  online) and never reach the browser. Spotify
  tokens stay in their own table on the server: never sent to the browser or
  included in the data export, and deleted with the account.
- The page may load nothing from outside except Spotify's player iframe and
  playlist covers (Content-Security-Policy).

## How saving works

The desk loads everything once at sign-in. Changes are batched and sent about a
second later in one request, and sent right away when the tab is hidden or
closed. If a save fails, the desk footer says so and the save is retried.
