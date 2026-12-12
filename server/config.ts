import { existsSync } from 'node:fs'
import { resolve } from 'node:path'

function number(name: string, fallback: number): number {
  const value = Number(process.env[name])
  return Number.isFinite(value) && value > 0 ? value : fallback
}

const root = resolve(import.meta.dirname, '..')

// Loaded here rather than with node's --env-file-if-exists flag: in watch mode
// on Windows that flag restarts the server over and over while .env is missing.
const envFile = resolve(root, '.env')
if (existsSync(envFile)) process.loadEnvFile(envFile)

const port = number('PORT', 8787)
/** Running as a Vercel function rather than as our own long-lived server. */
const vercel = Boolean(process.env.VERCEL)
const production = vercel || process.env.NODE_ENV === 'production' || process.argv.includes('--production')

/** The site's public https address on Vercel (production domain first), or '' anywhere else. */
const vercelUrl = vercel ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL || process.env.VERCEL_URL}` : ''

const dbPath = resolve(root, process.env.DATABASE_PATH ?? 'data/studywme.db')

export const config = {
  port,
  production,
  vercel,
  /** Where people use the app; Spotify sends them back here after linking. Empty means this server. */
  appUrl: (process.env.APP_URL ?? (production ? '' : 'http://localhost:5173')).replace(/\/+$/, ''),
  spotify: {
    clientId: process.env.SPOTIFY_CLIENT_ID ?? '',
    // Spotify rejects "localhost" in redirect URIs; a loopback IP is allowed over plain http.
    redirectUri:
      process.env.SPOTIFY_REDIRECT_URI ??
      (vercelUrl ? `${vercelUrl}/api/spotify/callback` : `http://127.0.0.1:${port}/api/spotify/callback`),
  },
  database: {
    /** A Turso database (libsql://...) when set; otherwise a SQLite file on this machine. */
    url: process.env.TURSO_DATABASE_URL || `file:${dbPath.replaceAll('\\', '/')}`,
    authToken: process.env.TURSO_AUTH_TOKEN || undefined,
    /** Shown in the startup log. */
    label: process.env.TURSO_DATABASE_URL ? process.env.TURSO_DATABASE_URL : dbPath,
    localPath: process.env.TURSO_DATABASE_URL ? '' : dbPath,
  },
  distDir: resolve(root, 'dist'),
  sessionDays: number('SESSION_DAYS', 30),
  groq: {
    key: process.env.GROQ_API_KEY ?? '',
    model: process.env.GROQ_MODEL ?? 'llama-3.3-70b-versatile',
  },
  gemini: {
    key: process.env.GEMINI_API_KEY ?? '',
    model: process.env.GEMINI_MODEL ?? 'gemini-2.5-flash',
  },
}
