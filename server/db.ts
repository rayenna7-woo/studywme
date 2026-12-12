import { mkdirSync } from 'node:fs'
import { dirname } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { config } from './config.ts'

mkdirSync(dirname(config.dbPath), { recursive: true })

export const db = new DatabaseSync(config.dbPath)

db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA foreign_keys = ON;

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
`)

export type UserRow = {
  id: string
  name: string
  email: string
  password_hash: string
}

const statements = {
  insertUser: db.prepare('INSERT INTO users (id, name, email, password_hash, created_at) VALUES (?, ?, ?, ?, ?)'),
  userByEmail: db.prepare('SELECT id, name, email, password_hash FROM users WHERE email = ?'),
  userById: db.prepare('SELECT id, name, email, password_hash FROM users WHERE id = ?'),
  updatePassword: db.prepare('UPDATE users SET password_hash = ? WHERE id = ?'),
  deleteUser: db.prepare('DELETE FROM users WHERE id = ?'),
  deleteUserSessions: db.prepare('DELETE FROM sessions WHERE user_id = ?'),
  renameUser: db.prepare('UPDATE users SET name = ? WHERE id = ?'),
  insertSession: db.prepare('INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)'),
  userBySession: db.prepare(`
    SELECT u.id, u.name, u.email, u.password_hash
    FROM sessions s JOIN users u ON u.id = s.user_id
    WHERE s.token_hash = ? AND s.expires_at > ?
  `),
  deleteSession: db.prepare('DELETE FROM sessions WHERE token_hash = ?'),
  deleteExpired: db.prepare('DELETE FROM sessions WHERE expires_at <= ?'),
  allData: db.prepare('SELECT name, json FROM user_data WHERE user_id = ?'),
  upsertData: db.prepare(`
    INSERT INTO user_data (user_id, name, json, updated_at) VALUES (?, ?, ?, ?)
    ON CONFLICT (user_id, name) DO UPDATE SET json = excluded.json, updated_at = excluded.updated_at
  `),
  spotifyLink: db.prepare('SELECT access_token, refresh_token, expires_at, display_name FROM spotify_links WHERE user_id = ?'),
  upsertSpotifyLink: db.prepare(`
    INSERT INTO spotify_links (user_id, access_token, refresh_token, expires_at, display_name, linked_at) VALUES (?, ?, ?, ?, ?, ?)
    ON CONFLICT (user_id) DO UPDATE SET
      access_token = excluded.access_token, refresh_token = excluded.refresh_token,
      expires_at = excluded.expires_at, display_name = excluded.display_name
  `),
  updateSpotifyTokens: db.prepare('UPDATE spotify_links SET access_token = ?, refresh_token = ?, expires_at = ? WHERE user_id = ?'),
  deleteSpotifyLink: db.prepare('DELETE FROM spotify_links WHERE user_id = ?'),
}

export type SpotifyLinkRow = {
  access_token: string
  refresh_token: string
  expires_at: number
  display_name: string
}

export function spotifyLink(userId: string): SpotifyLinkRow | undefined {
  return statements.spotifyLink.get(userId) as SpotifyLinkRow | undefined
}

export function saveSpotifyLink(userId: string, link: SpotifyLinkRow): void {
  statements.upsertSpotifyLink.run(userId, link.access_token, link.refresh_token, link.expires_at, link.display_name, Date.now())
}

export function updateSpotifyTokens(userId: string, accessToken: string, refreshToken: string, expiresAt: number): void {
  statements.updateSpotifyTokens.run(accessToken, refreshToken, expiresAt, userId)
}

export function deleteSpotifyLink(userId: string): void {
  statements.deleteSpotifyLink.run(userId)
}

export function insertUser(id: string, name: string, email: string, passwordHash: string): void {
  statements.insertUser.run(id, name, email, passwordHash, Date.now())
}

export function userByEmail(email: string): UserRow | undefined {
  return statements.userByEmail.get(email) as UserRow | undefined
}

export function userById(id: string): UserRow | undefined {
  return statements.userById.get(id) as UserRow | undefined
}

export function updatePassword(id: string, passwordHash: string): void {
  statements.updatePassword.run(passwordHash, id)
}

/** Removes the user; their sessions and saved data go with them (ON DELETE CASCADE). */
export function deleteUser(id: string): void {
  statements.deleteUser.run(id)
}

export function deleteUserSessions(userId: string): void {
  statements.deleteUserSessions.run(userId)
}

export function renameUser(id: string, name: string): void {
  statements.renameUser.run(name, id)
}

export function insertSession(tokenHash: string, userId: string, expiresAt: number): void {
  statements.insertSession.run(tokenHash, userId, expiresAt)
}

export function userBySession(tokenHash: string): UserRow | undefined {
  return statements.userBySession.get(tokenHash, Date.now()) as UserRow | undefined
}

export function deleteSession(tokenHash: string): void {
  statements.deleteSession.run(tokenHash)
}

export function deleteExpiredSessions(): void {
  statements.deleteExpired.run(Date.now())
}

export function allUserData(userId: string): Record<string, unknown> {
  const rows = statements.allData.all(userId) as { name: string; json: string }[]
  return Object.fromEntries(rows.map((row) => [row.name, JSON.parse(row.json)]))
}

export function saveUserData(userId: string, entries: [name: string, json: string][]): void {
  const now = Date.now()
  db.exec('BEGIN')
  try {
    for (const [name, json] of entries) statements.upsertData.run(userId, name, json, now)
    db.exec('COMMIT')
  } catch (err) {
    db.exec('ROLLBACK')
    throw err
  }
}
