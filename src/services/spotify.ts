import type { SpotifyPlaylist } from '../types'
import { api } from './api'

/** Sends the browser to Spotify to allow access; Spotify brings it back to /?spotify=<outcome>. */
export async function connectSpotify(): Promise<void> {
  const { url } = await api<{ url: string }>('POST', '/spotify/connect', {})
  window.location.assign(url)
}

export async function disconnectSpotify(): Promise<void> {
  await api('POST', '/spotify/disconnect', {})
}

export async function fetchPlaylists(): Promise<SpotifyPlaylist[]> {
  const { playlists } = await api<{ playlists: SpotifyPlaylist[] }>('GET', '/spotify/playlists')
  return playlists
}

/** What each `?spotify=` outcome from the link flow means to the person. */
export const LINK_MESSAGES: Record<string, string> = {
  connected: 'Spotify connected. Pick playlists to put on your desk.',
  denied: 'Spotify wasn’t connected: access was declined.',
  expired: 'That Spotify link timed out. Try connecting again.',
  'not-allowed': 'Spotify refused this account. While the Spotify app is in development mode, add the account under User Management in the Spotify dashboard.',
  error: 'Spotify couldn’t be connected. Try again in a minute.',
}

// ---------------------------------------------------------------------------
// Spotify's embed player, used as a plain iframe. Spotify's own iFrame API script needs
// eval, which our Content-Security-Policy forbids, so we speak its small message
// protocol directly: the embed says `ready` and sends `playback_update`s, and takes
// commands such as `play`. If Spotify changes these messages the player still works;
// only the record stops following play/pause.

export const EMBED_ORIGIN = 'https://open.spotify.com'

export function embedUrl(playlistId: string): string {
  // utm_source=iframe-api is what makes the embed talk to the page.
  return `${EMBED_ORIGIN}/embed/playlist/${encodeURIComponent(playlistId)}?utm_source=iframe-api`
}

export type EmbedMessage = { type: 'ready' } | { type: 'playback'; paused: boolean }

export function readEmbedMessage(data: unknown): EmbedMessage | null {
  if (typeof data !== 'object' || data === null || !('type' in data)) return null
  if (data.type === 'ready') return { type: 'ready' }
  if (data.type === 'playback_update' && 'payload' in data && typeof data.payload === 'object' && data.payload !== null && 'isPaused' in data.payload) {
    return { type: 'playback', paused: data.payload.isPaused === true }
  }
  return null
}

export function sendEmbedCommand(frame: HTMLIFrameElement | null, command: 'load_complete_ack' | 'play'): void {
  frame?.contentWindow?.postMessage({ command }, EMBED_ORIGIN)
}
