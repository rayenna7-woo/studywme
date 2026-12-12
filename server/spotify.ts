import { createHash, randomBytes } from 'node:crypto'
import type { SpotifyPlaylist, SpotifyStatus } from '../src/types.ts'
import { config } from './config.ts'
import * as db from './db.ts'
import { HttpError, isObject } from './http.ts'

// Linking uses Spotify's Authorization Code flow with PKCE, run on the server:
// only the client ID is needed (no secret), and the tokens never reach the browser.

const AUTHORIZE_URL = 'https://accounts.spotify.com/authorize'
const TOKEN_URL = 'https://accounts.spotify.com/api/token'
const API_URL = 'https://api.spotify.com/v1'
const SCOPES = 'playlist-read-private playlist-read-collaborative'
const LINK_WINDOW_MS = 10 * 60_000
/** Refresh a little early so a token never expires halfway through a request. */
const EXPIRY_MARGIN_MS = 60_000
const PAGE_SIZE = 50
const MAX_PAGES = 4

type PendingLink = { userId: string; verifier: string; expiresAt: number }
/** Links started but not finished yet, keyed by the OAuth `state` value. */
const pendingLinks = new Map<string, PendingLink>()

export type LinkOutcome = 'connected' | 'denied' | 'expired' | 'not-allowed' | 'error'

export function isConfigured(): boolean {
  return config.spotify.clientId !== ''
}

export function status(userId: string): SpotifyStatus {
  const link = isConfigured() ? db.spotifyLink(userId) : undefined
  return { configured: isConfigured(), connected: Boolean(link), name: link?.display_name ?? '' }
}

/** Returns the Spotify page to send the person to. */
export function startLink(userId: string): string {
  if (!isConfigured()) throw new HttpError(503, 'Spotify isn’t set up on this server. Add SPOTIFY_CLIENT_ID to .env.')
  dropExpiredLinks()
  const state = base64url(randomBytes(24))
  const verifier = base64url(randomBytes(48))
  pendingLinks.set(state, { userId, verifier, expiresAt: Date.now() + LINK_WINDOW_MS })

  const url = new URL(AUTHORIZE_URL)
  url.search = new URLSearchParams({
    client_id: config.spotify.clientId,
    response_type: 'code',
    redirect_uri: config.spotify.redirectUri,
    code_challenge_method: 'S256',
    code_challenge: base64url(createHash('sha256').update(verifier).digest()),
    state,
    scope: SCOPES,
  }).toString()
  return url.toString()
}

/** Handles Spotify's redirect back to us. The state value says whose link this is, so no cookie is needed. */
export async function finishLink(params: URLSearchParams): Promise<LinkOutcome> {
  const state = params.get('state') ?? ''
  const pending = pendingLinks.get(state)
  pendingLinks.delete(state)
  if (!pending || pending.expiresAt < Date.now()) return 'expired'
  if (params.get('error')) return 'denied'
  const code = params.get('code')
  if (!code) return 'error'

  try {
    const tokens = await requestTokens({
      grant_type: 'authorization_code',
      code,
      redirect_uri: config.spotify.redirectUri,
      code_verifier: pending.verifier,
    })
    if (!tokens.refresh_token) return 'error'
    const profile = await spotifyGet(tokens.access_token, '/me')
    const name = isObject(profile) && typeof profile.display_name === 'string' && profile.display_name ? profile.display_name : 'Spotify'
    db.saveSpotifyLink(pending.userId, {
      access_token: tokens.access_token,
      refresh_token: tokens.refresh_token,
      expires_at: Date.now() + tokens.expires_in * 1000,
      display_name: name,
    })
    return 'connected'
  } catch (err) {
    if (err instanceof HttpError && err.status === 403) return 'not-allowed'
    console.error('[spotify] linking failed', err)
    return 'error'
  }
}

export function unlink(userId: string): void {
  db.deleteSpotifyLink(userId)
}

/** The person's own and followed playlists, newest first as Spotify orders them. */
export async function playlists(userId: string): Promise<SpotifyPlaylist[]> {
  const token = await accessToken(userId)
  const result: SpotifyPlaylist[] = []
  for (let page = 0; page < MAX_PAGES; page++) {
    const data = await spotifyGet(token, `/me/playlists?limit=${PAGE_SIZE}&offset=${page * PAGE_SIZE}`, userId)
    const items = isObject(data) && Array.isArray(data.items) ? data.items : []
    for (const item of items) {
      const playlist = toPlaylist(item)
      if (playlist) result.push(playlist)
    }
    if (!isObject(data) || !data.next) break
  }
  return result
}

// ---------------------------------------------------------------------------

function toPlaylist(item: unknown): SpotifyPlaylist | null {
  if (!isObject(item) || typeof item.id !== 'string' || typeof item.name !== 'string') return null
  const images = Array.isArray(item.images) ? item.images.filter(isObject) : []
  // Images come largest first; the smallest is plenty for a thumbnail.
  const image = [...images].reverse().find((img) => typeof img.url === 'string')
  // Spotify renamed the playlist's `tracks` summary to `items` in 2026; read either.
  const summary = isObject(item.items) ? item.items : isObject(item.tracks) ? item.tracks : {}
  const owner = isObject(item.owner) && typeof item.owner.display_name === 'string' ? item.owner.display_name : ''
  return {
    id: item.id,
    name: item.name,
    image: typeof image?.url === 'string' ? image.url : '',
    tracks: typeof summary.total === 'number' ? summary.total : 0,
    owner,
  }
}

async function accessToken(userId: string): Promise<string> {
  const link = db.spotifyLink(userId)
  if (!link) throw new HttpError(409, 'Connect Spotify first.')
  if (link.expires_at - EXPIRY_MARGIN_MS > Date.now()) return link.access_token

  let tokens: TokenResponse
  try {
    tokens = await requestTokens({ grant_type: 'refresh_token', refresh_token: link.refresh_token })
  } catch (err) {
    if (err instanceof SpotifyAuthError) {
      // The person removed access on Spotify's side, or the link is too old: start over.
      db.deleteSpotifyLink(userId)
      throw new HttpError(409, 'Spotify access ended. Connect Spotify again.')
    }
    throw err
  }
  // Spotify may or may not rotate the refresh token.
  db.updateSpotifyTokens(userId, tokens.access_token, tokens.refresh_token ?? link.refresh_token, Date.now() + tokens.expires_in * 1000)
  return tokens.access_token
}

type TokenResponse = { access_token: string; refresh_token?: string; expires_in: number }

/** Spotify turned down the code or refresh token itself (as opposed to being unreachable). */
class SpotifyAuthError extends Error {}

async function requestTokens(params: Record<string, string>): Promise<TokenResponse> {
  const res = await fetchSpotify(TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ ...params, client_id: config.spotify.clientId }),
  })
  const data: unknown = await res.json().catch(() => null)
  if (res.status === 400 || res.status === 401) throw new SpotifyAuthError(`token request refused (${res.status}): ${JSON.stringify(data)}`)
  if (!res.ok) throw new HttpError(502, 'Spotify didn’t answer properly. Try again in a minute.')
  if (!isObject(data) || typeof data.access_token !== 'string' || typeof data.expires_in !== 'number') {
    throw new HttpError(502, 'Spotify sent an answer the app couldn’t read.')
  }
  return {
    access_token: data.access_token,
    refresh_token: typeof data.refresh_token === 'string' ? data.refresh_token : undefined,
    expires_in: data.expires_in,
  }
}

async function spotifyGet(token: string, path: string, userId?: string): Promise<unknown> {
  const res = await fetchSpotify(`${API_URL}${path}`, { headers: { Authorization: `Bearer ${token}` } })
  if (res.ok) return res.json()
  if (res.status === 401 && userId) {
    db.deleteSpotifyLink(userId)
    throw new HttpError(409, 'Spotify access ended. Connect Spotify again.')
  }
  // Development-mode apps only work for Spotify accounts added under "User Management".
  if (res.status === 403) throw new HttpError(403, 'Spotify refused. In development mode, add this Spotify account under User Management in the Spotify dashboard.')
  if (res.status === 429) throw new HttpError(429, 'Spotify is getting too many requests. Try again in a minute.')
  throw new HttpError(502, 'Spotify didn’t answer properly. Try again in a minute.')
}

async function fetchSpotify(url: string, init: RequestInit): Promise<Response> {
  try {
    return await fetch(url, { ...init, signal: AbortSignal.timeout(15_000) })
  } catch {
    throw new HttpError(502, 'Can’t reach Spotify right now. Try again in a minute.')
  }
}

function dropExpiredLinks(): void {
  const now = Date.now()
  for (const [state, link] of pendingLinks) if (link.expiresAt < now) pendingLinks.delete(state)
}

function base64url(bytes: Buffer): string {
  return bytes.toString('base64url')
}
