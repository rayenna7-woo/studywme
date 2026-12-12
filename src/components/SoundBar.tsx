import { useEffect, useState, useSyncExternalStore } from 'react'
import { currentAmbient, playAmbient, setAmbientVolume, stopAmbient, subscribeAmbient } from '../services/sound'
import { LINK_MESSAGES } from '../services/spotify'
import { useSession, useUserState } from '../state/session'
import { useToast } from '../state/toast'
import type { AmbientId, SpotifyPlaylist } from '../types'
import { NoteIcon, VolumeIcon } from './icons'
import { Popover } from './Popover'
import { SpotifyPanel, SpotifyPlayer } from './Spotify'
import { Vinyl } from './Vinyl'

const SOUNDS: { id: AmbientId; label: string; color: string }[] = [
  { id: 'rain', label: 'Rain', color: '#a9c3e4' },
  { id: 'fire', label: 'Fireplace', color: '#f2b544' },
  { id: 'waves', label: 'Waves', color: '#93c7c0' },
  { id: 'birds', label: 'Birds', color: '#b4cc9f' },
]
const QUIET_COLOR = '#e6e1d3'
const SPOTIFY_COLOR = '#a8dcb5'
const MAX_LINKED = 20

export function SoundBar() {
  const { prefs, updatePrefs } = useSession()
  const toast = useToast()
  const ambient = useSyncExternalStore(subscribeAmbient, currentAmbient)
  const [linked, setLinked] = useUserState<SpotifyPlaylist[]>('playlists', [])
  const [onTurntable, setOnTurntable] = useState<SpotifyPlaylist | null>(null)
  const [musicPlaying, setMusicPlaying] = useState(false)

  useEffect(() => stopAmbient, [])

  // Coming back from Spotify's consent page: say how it went, then tidy the address bar.
  useEffect(() => {
    const url = new URL(window.location.href)
    const outcome = url.searchParams.get('spotify')
    if (outcome === null) return
    toast(LINK_MESSAGES[outcome] ?? LINK_MESSAGES.error)
    url.searchParams.delete('spotify')
    window.history.replaceState(null, '', url.pathname + url.search + url.hash)
  }, [toast])

  const toggle = (id: AmbientId) => {
    if (ambient === id) stopAmbient()
    else playAmbient(id, prefs.volume)
  }

  const changeVolume = (value: number) => {
    setAmbientVolume(value)
    updatePrefs({ volume: value })
  }

  const toggleLink = (playlist: SpotifyPlaylist) =>
    setLinked((all) => (all.some((p) => p.id === playlist.id) ? all.filter((p) => p.id !== playlist.id) : [...all, playlist].slice(0, MAX_LINKED)))

  const closePlayer = () => {
    setOnTurntable(null)
    setMusicPlaying(false)
  }

  const sound = SOUNDS.find((s) => s.id === ambient)
  // Music wins the label while it plays; a paused playlist still shows on a still record.
  const record =
    onTurntable && (musicPlaying || !sound)
      ? { title: onTurntable.name, labelColor: SPOTIFY_COLOR, spinning: musicPlaying }
      : { title: sound?.label ?? 'quiet', labelColor: sound?.color ?? QUIET_COLOR, spinning: Boolean(sound) }

  return (
    <div className="soundbar-wrap">
      {onTurntable && <SpotifyPlayer playlist={onTurntable} onClose={closePlayer} onPlayingChange={setMusicPlaying} />}
      <div className="soundbar paper" role="group" aria-label="Background sound">
        <Vinyl {...record} />
        {SOUNDS.map((s) => (
          <button key={s.id} type="button" className="soundbar__item" aria-pressed={ambient === s.id} onClick={() => toggle(s.id)}>
            {s.label}
          </button>
        ))}
        <Popover
          label="Spotify"
          placement="above"
          panelClassName="spotify"
          triggerClassName={`soundbar__item soundbar__item--music${onTurntable ? ' is-on' : ''}`}
          trigger={
            <>
              <NoteIcon /> Spotify
            </>
          }
        >
          <SpotifyPanel linked={linked} onToggleLink={toggleLink} playingId={onTurntable?.id ?? null} onPlay={setOnTurntable} />
        </Popover>
        <label className="soundbar__volume">
          <VolumeIcon />
          <span className="visually-hidden">Volume</span>
          <input type="range" min={0} max={1} step={0.05} value={prefs.volume} onChange={(e) => changeVolume(Number(e.target.value))} />
        </label>
      </div>
    </div>
  )
}
