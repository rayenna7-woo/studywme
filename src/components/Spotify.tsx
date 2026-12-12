import { useCallback, useEffect, useRef, useState } from 'react'
import { ApiError } from '../services/api'
import { EMBED_ORIGIN, connectSpotify, disconnectSpotify, embedUrl, fetchPlaylists, readEmbedMessage, sendEmbedCommand } from '../services/spotify'
import { useSession } from '../state/session'
import { useToast } from '../state/toast'
import type { SpotifyPlaylist } from '../types'
import { CloseIcon, NoteIcon, PlayIcon } from './icons'

const MAX_LINKED = 20
const FILTER_FROM = 8

type PanelProps = {
  linked: SpotifyPlaylist[]
  onToggleLink: (playlist: SpotifyPlaylist) => void
  playingId: string | null
  onPlay: (playlist: SpotifyPlaylist) => void
}

/** The sound bar's Spotify popover: connect, pick playlists for the desk, and play one. */
export function SpotifyPanel({ linked, onToggleLink, playingId, onPlay }: PanelProps) {
  const { spotify } = useSession()

  return (
    <>
      <h2 className="panel-title">Spotify</h2>
      {linked.length > 0 && <DeskPlaylists linked={linked} onToggleLink={onToggleLink} playingId={playingId} onPlay={onPlay} />}
      {!spotify.configured ? (
        <p className="spotify__note">
          Spotify isn’t set up on this server yet. Add <code>SPOTIFY_CLIENT_ID</code> to the server’s <code>.env</code>; the README explains how.
        </p>
      ) : spotify.connected ? (
        <AccountPlaylists linked={linked} onToggleLink={onToggleLink} />
      ) : (
        <ConnectPrompt hasLinked={linked.length > 0} />
      )}
    </>
  )
}

function DeskPlaylists({ linked, onToggleLink, playingId, onPlay }: PanelProps) {
  return (
    <section className="spotify__section" aria-label="Playlists on your desk">
      <h3 className="spotify__heading">On your desk</h3>
      <ul className="playlists">
        {linked.map((p) => {
          const current = p.id === playingId
          return (
            <li key={p.id} className="playlist">
              <button type="button" className="playlist__main" aria-current={current || undefined} onClick={() => onPlay(p)}>
                <Cover playlist={p} />
                <PlaylistText playlist={p} />
                <span className="playlist__play">{current ? 'Playing' : <PlayIcon />}</span>
              </button>
              <button type="button" className="icon-btn playlist__remove" aria-label={`Take ${p.name} off your desk`} onClick={() => onToggleLink(p)}>
                <CloseIcon />
              </button>
            </li>
          )
        })}
      </ul>
    </section>
  )
}

function ConnectPrompt({ hasLinked }: { hasLinked: boolean }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const connect = () => {
    setBusy(true)
    setError('')
    connectSpotify().catch((err: Error) => {
      setError(err.message)
      setBusy(false)
    })
  }

  return (
    <div className="spotify__section">
      <p className="spotify__note">
        {hasLinked
          ? 'Connect again to add more playlists.'
          : 'Connect your Spotify account to bring your playlists to the desk. They play in a small Spotify player next to the record.'}
      </p>
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      <button type="button" className="btn btn--lamp btn--wide" onClick={connect} disabled={busy}>
        {busy ? 'Opening Spotify…' : 'Connect Spotify'}
      </button>
    </div>
  )
}

function AccountPlaylists({ linked, onToggleLink }: Pick<PanelProps, 'linked' | 'onToggleLink'>) {
  const { spotify, setSpotify } = useSession()
  const toast = useToast()
  const [mine, setMine] = useState<SpotifyPlaylist[] | null>(null)
  const [error, setError] = useState('')
  const [filter, setFilter] = useState('')

  const load = useCallback(() => {
    fetchPlaylists().then(setMine, (err: Error) => {
      setError(err.message)
      // The server dropped the link (access was removed on Spotify's side): say so, then offer to connect again.
      if (err instanceof ApiError && err.status === 409) {
        toast(err.message)
        setSpotify({ configured: true, connected: false, name: '' })
      }
    })
  }, [setSpotify, toast])

  useEffect(load, [load])

  const retry = () => {
    setError('')
    setMine(null)
    load()
  }

  const disconnect = () => {
    disconnectSpotify().then(
      () => setSpotify({ configured: true, connected: false, name: '' }),
      (err: Error) => setError(err.message),
    )
  }

  const linkedIds = new Set(linked.map((p) => p.id))
  const query = filter.trim().toLowerCase()
  const shown = mine?.filter((p) => !query || p.name.toLowerCase().includes(query)) ?? []
  const full = linked.length >= MAX_LINKED

  return (
    <section className="spotify__section" aria-label="Your Spotify playlists">
      <div className="spotify__account">
        <h3 className="spotify__heading">Your playlists</h3>
        <p className="spotify__who">
          {spotify.name} ·{' '}
          <button type="button" className="link" onClick={disconnect}>
            Disconnect
          </button>
        </p>
      </div>

      {error ? (
        <div className="spotify__note">
          <p className="form-error" role="alert">
            {error}
          </p>
          {spotify.connected && (
            <button type="button" className="btn btn--quiet" onClick={retry}>
              Try again
            </button>
          )}
        </div>
      ) : mine === null ? (
        <p className="spotify__note" aria-live="polite">
          Loading your playlists…
        </p>
      ) : mine.length === 0 ? (
        <p className="spotify__note">No playlists on this Spotify account yet.</p>
      ) : (
        <>
          {mine.length > FILTER_FROM && (
            <label className="spotify__filter">
              <span className="visually-hidden">Find a playlist</span>
              <input type="search" placeholder="Find a playlist" value={filter} onChange={(e) => setFilter(e.target.value)} />
            </label>
          )}
          {full && <p className="spotify__note">Your desk holds {MAX_LINKED} playlists. Take one off to add another.</p>}
          <ul className="playlists playlists--scroll">
            {shown.map((p) => {
              const added = linkedIds.has(p.id)
              return (
                <li key={p.id} className="playlist playlist--row">
                  <Cover playlist={p} />
                  <PlaylistText playlist={p} />
                  <button
                    type="button"
                    className={`playlist__add${added ? ' is-added' : ''}`}
                    aria-pressed={added}
                    aria-label={added ? `${p.name} is on your desk. Take it off` : `Add ${p.name} to your desk`}
                    disabled={!added && full}
                    onClick={() => onToggleLink(p)}
                  >
                    {added ? 'On desk' : 'Add'}
                  </button>
                </li>
              )
            })}
            {shown.length === 0 && <li className="spotify__note">No playlist matches “{filter.trim()}”.</li>}
          </ul>
        </>
      )}
    </section>
  )
}

function Cover({ playlist }: { playlist: SpotifyPlaylist }) {
  return playlist.image ? (
    <img className="playlist__cover" src={playlist.image} alt="" loading="lazy" referrerPolicy="no-referrer" />
  ) : (
    <span className="playlist__cover playlist__cover--blank">
      <NoteIcon />
    </span>
  )
}

function PlaylistText({ playlist }: { playlist: SpotifyPlaylist }) {
  const meta = [playlist.tracks ? `${playlist.tracks} ${playlist.tracks === 1 ? 'song' : 'songs'}` : '', playlist.owner].filter(Boolean).join(' · ')
  return (
    <span className="playlist__text">
      <span className="playlist__name">{playlist.name}</span>
      {meta && <span className="playlist__meta">{meta}</span>}
    </span>
  )
}

// ---------------------------------------------------------------------------

type PlayerProps = {
  playlist: SpotifyPlaylist
  onClose: () => void
  onPlayingChange: (playing: boolean) => void
}

/** A small Spotify embed above the sound bar. It reports play/pause so the record can spin along. */
export function SpotifyPlayer({ playlist, onClose, onPlayingChange }: PlayerProps) {
  const frame = useRef<HTMLIFrameElement>(null)
  const reportPlaying = useRef(onPlayingChange)

  useEffect(() => {
    reportPlaying.current = onPlayingChange
  }, [onPlayingChange])

  useEffect(() => {
    const onMessage = (e: MessageEvent) => {
      // Only our own embed counts, not any other Spotify frame the page might hold.
      if (e.origin !== EMBED_ORIGIN || e.source !== frame.current?.contentWindow) return
      const message = readEmbedMessage(e.data)
      if (message?.type === 'ready') {
        sendEmbedCommand(frame.current, 'load_complete_ack')
        // Browsers may block this until the person presses play in the embed; that's fine.
        sendEmbedCommand(frame.current, 'play')
      } else if (message?.type === 'playback') {
        reportPlaying.current(!message.paused)
      }
    }
    window.addEventListener('message', onMessage)
    return () => {
      window.removeEventListener('message', onMessage)
      reportPlaying.current(false)
    }
  }, [])

  // A different playlist gets a fresh embed, which is paused until it reports otherwise.
  useEffect(() => reportPlaying.current(false), [playlist.id])

  return (
    <div className="spotify-player paper" role="region" aria-label="Spotify player">
      <div className="spotify-player__head">
        <p className="spotify-player__title">
          <NoteIcon /> <span>{playlist.name}</span>
        </p>
        <button type="button" className="icon-btn spotify-player__close" aria-label="Close the Spotify player" onClick={onClose}>
          <CloseIcon />
        </button>
      </div>
      <iframe
        key={playlist.id}
        ref={frame}
        className="spotify-player__frame"
        title={`Spotify: ${playlist.name}`}
        src={embedUrl(playlist.id)}
        height="80"
        allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
      />
    </div>
  )
}
