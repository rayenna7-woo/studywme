import { mkdirSync } from 'node:fs'
import { dirname } from 'node:path'
import type { Client, InStatement, Row } from '@libsql/client'
import { config } from './config.ts'

// Either a Turso database in the cloud (on Vercel) or a plain SQLite file on
// this machine (npm run dev / npm start), behind the same client interface.

async function connect(): Promise<Client> {
  const { url, authToken, localPath } = config.database
  if (localPath) {
    mkdirSync(dirname(localPath), { recursive: true })
    // The full client is only needed for a local file; it loads a native library.
    const { createClient } = await import('@libsql/client')
    return createClient({ url })
  }
  // Over plain HTTPS: nothing native to bundle, and no connection left open
  // between requests (which a paused serverless function would break).
  const { createClient } = await import('@libsql/client/web')
  return createClient({ url: url.replace(/^libsql:/, 'https:'), authToken })
}

let client: Client

export const SCHEMA = `
  CREATE TABLE IF NOT EXISTS users (
    id            TEXT PRIMARY KEY,
    name          TEXT NOT NULL,
    email         TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    created_at    INTEGER NOT NULL
  );

  -- Only a SHA-256 of the session token is stored, so a leaked database
  -- can't be used to sign in as anyone.
  CREATE TABLE IF NOT EXISTS sessions (
    token_hash TEXT PRIMARY KEY,
    user_id    TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    expires_at INTEGER NOT NULL
  );
  CREATE INDEX IF NOT EXISTS sessions_user ON sessions(user_id);

  -- One JSON document per user per kind of data: prefs, cards, feynman, chat, stats, pomodoroTask.
  CREATE TABLE IF NOT EXISTS user_data (
    user_id    TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    name       TEXT NOT NULL,
    json       TEXT NOT NULL,
    updated_at INTEGER NOT NULL,
    PRIMARY KEY (user_id, name)
  );

  -- A linked Spotify account. Kept apart from user_data so tokens never reach the browser or an export.
  CREATE TABLE IF NOT EXISTS spotify_links (
    user_id       TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    access_token  TEXT NOT NULL,
    refresh_token TEXT NOT NULL,
    expires_at    INTEGER NOT NULL,
    display_name  TEXT NOT NULL,
    linked_at     INTEGER NOT NULL
  );

  -- Spotify links that were started but not finished yet, keyed by the OAuth state value.
  -- In the database (not in memory) because on Vercel each request may run in a fresh process.
  CREATE TABLE IF NOT EXISTS spotify_pending (
    state      TEXT PRIMARY KEY,
    user_id    TEXT NOT NULL,
    verifier   TEXT NOT NULL,
    expires_at INTEGER NOT NULL
  );

  -- Fixed-window rate limit counters, shared by every server process.
  CREATE TABLE IF NOT EXISTS rate_limits (
    key      TEXT PRIMARY KEY,
    count    INTEGER NOT NULL,
    reset_at INTEGER NOT NULL
  );
`

let ready: Promise<void> | undefined

/** Creates the tables on first use (once per process). */
function init(): Promise<void> {
  ready ??= (async () => {
    if (config.vercel && config.database.localPath) {
      throw new Error('No database configured: set TURSO_DATABASE_URL and TURSO_AUTH_TOKEN in the Vercel project.')
    }
    client ??= await connect()
    await client.executeMultiple(SCHEMA)
  })().catch((err: unknown) => {
    ready = undefined // try again on the next request
    throw err
  })
  return ready
}

async function run(sql: string, args: (string | number)[] = []): Promise<void> {
  await init()
  await client.execute({ sql, args })
}

async function first(sql: string, args: (string | number)[] = []): Promise<Row | undefined> {
  await init()
  return (await client.execute({ sql, args })).rows[0]
}

async function all(sql: string, args: (string | number)[] = []): Promise<Row[]> {
  await init()
  return (await client.execute({ sql, args })).rows
}

/** Runs the statements in one transaction: all of them happen, or none. */
async function batch(statements: InStatement[]): Promise<void> {
  await init()
  await client.batch(statements, 'write')
}

// ---------------------------------------------------------------------------
// Users and sessions

export type UserRow = {
  id: string
  name: string
  email: string
  password_hash: string
}

function toUser(row: Row | undefined): UserRow | undefined {
  if (!row) return undefined
  return { id: String(row.id), name: String(row.name), email: String(row.email), password_hash: String(row.password_hash) }
}

export async function insertUser(id: string, name: string, email: string, passwordHash: string): Promise<void> {
  await run('INSERT INTO users (id, name, email, password_hash, created_at) VALUES (?, ?, ?, ?, ?)', [id, name, email, passwordHash, Date.now()])
}

export async function userByEmail(email: string): Promise<UserRow | undefined> {
  return toUser(await first('SELECT id, name, email, password_hash FROM users WHERE email = ?', [email]))
}

export async function userById(id: string): Promise<UserRow | undefined> {
  return toUser(await first('SELECT id, name, email, password_hash FROM users WHERE id = ?', [id]))
}

export async function updatePassword(id: string, passwordHash: string): Promise<void> {
  await run('UPDATE users SET password_hash = ? WHERE id = ?', [passwordHash, id])
}

/** Removes the user and everything that belongs to them. */
export async function deleteUser(id: string): Promise<void> {
  // Deleted explicitly rather than relying on ON DELETE CASCADE, which needs
  // foreign keys switched on for the connection.
  await batch([
    { sql: 'DELETE FROM sessions WHERE user_id = ?', args: [id] },
    { sql: 'DELETE FROM user_data WHERE user_id = ?', args: [id] },
    { sql: 'DELETE FROM spotify_links WHERE user_id = ?', args: [id] },
    { sql: 'DELETE FROM spotify_pending WHERE user_id = ?', args: [id] },
    { sql: 'DELETE FROM users WHERE id = ?', args: [id] },
  ])
}

export async function deleteUserSessions(userId: string): Promise<void> {
  await run('DELETE FROM sessions WHERE user_id = ?', [userId])
}

export async function renameUser(id: string, name: string): Promise<void> {
  await run('UPDATE users SET name = ? WHERE id = ?', [name, id])
}

export async function insertSession(tokenHash: string, userId: string, expiresAt: number): Promise<void> {
  await run('INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)', [tokenHash, userId, expiresAt])
}

export async function userBySession(tokenHash: string): Promise<UserRow | undefined> {
  return toUser(
    await first(
      `SELECT u.id, u.name, u.email, u.password_hash
       FROM sessions s JOIN users u ON u.id = s.user_id
       WHERE s.token_hash = ? AND s.expires_at > ?`,
      [tokenHash, Date.now()],
    ),
  )
}

export async function deleteSession(tokenHash: string): Promise<void> {
  await run('DELETE FROM sessions WHERE token_hash = ?', [tokenHash])
}

/** Clears out expired sessions, rate-limit windows and unfinished Spotify links. */
export async function deleteExpired(): Promise<void> {
  const now = Date.now()
  await batch([
    { sql: 'DELETE FROM sessions WHERE expires_at <= ?', args: [now] },
    { sql: 'DELETE FROM rate_limits WHERE reset_at <= ?', args: [now] },
    { sql: 'DELETE FROM spotify_pending WHERE expires_at <= ?', args: [now] },
  ])
}

// ---------------------------------------------------------------------------
// Saved data

export async function allUserData(userId: string): Promise<Record<string, unknown>> {
  const rows = await all('SELECT name, json FROM user_data WHERE user_id = ?', [userId])
  return Object.fromEntries(rows.map((row) => [String(row.name), JSON.parse(String(row.json))]))
}

export async function saveUserData(userId: string, entries: [name: string, json: string][]): Promise<void> {
  if (entries.length === 0) return
  const now = Date.now()
  await batch(
    entries.map(([name, json]) => ({
      sql: `INSERT INTO user_data (user_id, name, json, updated_at) VALUES (?, ?, ?, ?)
            ON CONFLICT (user_id, name) DO UPDATE SET json = excluded.json, updated_at = excluded.updated_at`,
      args: [userId, name, json, now],
    })),
  )
}

// ---------------------------------------------------------------------------
// Rate limits

/** Counts one hit against `key` and returns the count in the current window. */
export async function hitRateLimit(key: string, windowMs: number): Promise<number> {
  const now = Date.now()
  const row = await first(
    `INSERT INTO rate_limits (key, count, reset_at) VALUES (?, 1, ?)
     ON CONFLICT (key) DO UPDATE SET
       count    = CASE WHEN reset_at <= ? THEN 1 ELSE count + 1 END,
       reset_at = CASE WHEN reset_at <= ? THEN excluded.reset_at ELSE reset_at END
     RETURNING count`,
    [key, now + windowMs, now, now],
  )
  return Number(row?.count ?? 1)
}

// ---------------------------------------------------------------------------
// Spotify

export type SpotifyLinkRow = {
  access_token: string
  refresh_token: string
  expires_at: number
  display_name: string
}

export async function spotifyLink(userId: string): Promise<SpotifyLinkRow | undefined> {
  const row = await first('SELECT access_token, refresh_token, expires_at, display_name FROM spotify_links WHERE user_id = ?', [userId])
  if (!row) return undefined
  return {
    access_token: String(row.access_token),
    refresh_token: String(row.refresh_token),
    expires_at: Number(row.expires_at),
    display_name: String(row.display_name),
  }
}

export async function saveSpotifyLink(userId: string, link: SpotifyLinkRow): Promise<void> {
  await run(
    `INSERT INTO spotify_links (user_id, access_token, refresh_token, expires_at, display_name, linked_at) VALUES (?, ?, ?, ?, ?, ?)
     ON CONFLICT (user_id) DO UPDATE SET
       access_token = excluded.access_token, refresh_token = excluded.refresh_token,
       expires_at = excluded.expires_at, display_name = excluded.display_name`,
    [userId, link.access_token, link.refresh_token, link.expires_at, link.display_name, Date.now()],
  )
}

export async function updateSpotifyTokens(userId: string, accessToken: string, refreshToken: string, expiresAt: number): Promise<void> {
  await run('UPDATE spotify_links SET access_token = ?, refresh_token = ?, expires_at = ? WHERE user_id = ?', [accessToken, refreshToken, expiresAt, userId])
}

export async function deleteSpotifyLink(userId: string): Promise<void> {
  await run('DELETE FROM spotify_links WHERE user_id = ?', [userId])
}

export type PendingLink = { userId: string; verifier: string; expiresAt: number }

export async function savePendingLink(state: string, link: PendingLink): Promise<void> {
  await run('INSERT INTO spotify_pending (state, user_id, verifier, expires_at) VALUES (?, ?, ?, ?)', [state, link.userId, link.verifier, link.expiresAt])
}

/** Returns the pending link for `state` and removes it, so a state value works only once. */
export async function takePendingLink(state: string): Promise<PendingLink | undefined> {
  const row = await first('DELETE FROM spotify_pending WHERE state = ? RETURNING user_id, verifier, expires_at', [state])
  if (!row) return undefined
  return { userId: String(row.user_id), verifier: String(row.verifier), expiresAt: Number(row.expires_at) }
}
