import { resolve } from 'node:path'

function number(name: string, fallback: number): number {
  const value = Number(process.env[name])
  return Number.isFinite(value) && value > 0 ? value : fallback
}

const root = resolve(import.meta.dirname, '..')

const port = number('PORT', 8787)
const production = process.env.NODE_ENV === 'production' || process.argv.includes('--production')

export const config = {
  port,
  production,
  /** Where people use the app; Spotify sends them back here after linking. Empty means this server. */
  appUrl: (process.env.APP_URL ?? (production ? '' : 'http://localhost:5173')).replace(/\/+$/, ''),
  spotify: {
    clientId: process.env.SPOTIFY_CLIENT_ID ?? '',
    // Spotify rejects "localhost" in redirect URIs; a loopback IP is allowed over plain http.
    redirectUri: process.env.SPOTIFY_REDIRECT_URI ?? `http://127.0.0.1:${port}/api/spotify/callback`,
  },
  dbPath: resolve(root, process.env.DATABASE_PATH ?? 'data/studywme.db'),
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
