// The long-lived server for running the app yourself: npm run dev (API only;
// Vite serves the page) or npm start (API and the built page from dist/).
// On Vercel, api/index.ts calls handleApi directly instead.
import { existsSync } from 'node:fs'
import { readFile, stat } from 'node:fs/promises'
import { createServer, type ServerResponse } from 'node:http'
import { extname, join, normalize, sep } from 'node:path'
import * as ai from './ai.ts'
import { handleApi } from './app.ts'
import { config } from './config.ts'
import * as db from './db.ts'
import * as spotify from './spotify.ts'

// ---------------------------------------------------------------------------
// In production the same process serves the built frontend from dist/.

const MIME: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.json': 'application/json',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
}

const SECURITY_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'same-origin',
  'Content-Security-Policy':
    // Spotify's embed player (an iframe; no outside scripts) and playlist covers are the only outside sources.
    "default-src 'self'; frame-src https://open.spotify.com; style-src 'self' 'unsafe-inline'; " +
    "img-src 'self' data: https://*.scdn.co https://*.spotifycdn.com; frame-ancestors 'none'; base-uri 'self'; form-action 'self'",
}

async function serveStatic(res: ServerResponse, path: string): Promise<void> {
  let decoded = path
  try {
    decoded = decodeURIComponent(path)
  } catch {
    // A malformed escape won't match a file, so the app shell is served instead.
  }
  const safe = normalize(decoded).replace(/^([/\\])+/, '')
  let file = join(config.distDir, safe)
  if (!file.startsWith(config.distDir + sep) && file !== config.distDir) file = config.distDir

  const isFile = await stat(file).then((s) => s.isFile(), () => false)
  // Unknown paths fall back to the app shell so client-side navigation still works.
  if (!isFile) file = join(config.distDir, 'index.html')

  try {
    const content = await readFile(file)
    const hashed = file.includes(`${sep}assets${sep}`)
    res.writeHead(200, {
      ...SECURITY_HEADERS,
      'Content-Type': MIME[extname(file)] ?? 'application/octet-stream',
      'Cache-Control': hashed ? 'public, max-age=31536000, immutable' : 'no-cache',
    })
    res.end(content)
  } catch {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' })
    res.end('Not found. Run "npm run build" first, or use "npm run dev" during development.')
  }
}

const server = createServer((req, res) => {
  const path = new URL(req.url ?? '/', 'http://local').pathname
  if (path.startsWith('/api/')) return void handleApi(req, res, path)
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405).end()
    return
  }
  void serveStatic(res, path)
})

await db.deleteExpired()
setInterval(() => void db.deleteExpired().catch((err: unknown) => console.error('[db] cleanup failed', err)), 60 * 60_000).unref()

server.listen(config.port, () => {
  const providers = (['groq', 'gemini'] as const).filter(ai.isConfigured)
  console.log(`study with me server on http://localhost:${config.port}`)
  console.log(`  database: ${config.database.label}`)
  console.log(`  AI: ${providers.length ? providers.join(', ') : 'no key set (add GROQ_API_KEY or GEMINI_API_KEY to .env)'}`)
  console.log(`  Spotify: ${spotify.isConfigured() ? `on (redirect URI ${config.spotify.redirectUri})` : 'off (add SPOTIFY_CLIENT_ID to .env)'}`)
  if (!config.production) console.log('  dev: open the Vite address from "npm run dev"; it forwards /api here')
  else if (!existsSync(config.distDir)) console.log('  dist/ is missing: run "npm run build" first')
})
