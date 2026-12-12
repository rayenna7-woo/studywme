import { SCENES, Scene } from '../scenes'
import { currentAmbient, playAmbient } from '../services/sound'
import { useBuddy } from '../state/buddy'
import { useDesk } from '../state/desk'
import { useSession } from '../state/session'
import type { AmbientId, SceneId } from '../types'
import { BuddyIcon, GearIcon, KeyboardIcon, WindowIcon } from './icons'
import { Popover } from './Popover'

const SOUND_NAMES: Record<AmbientId, string> = { rain: 'rain', fire: 'fire', waves: 'waves', birds: 'birdsong' }

function WallpaperPicker() {
  const { prefs, updatePrefs } = useSession()

  const pick = (id: SceneId, pairsWith: AmbientId) => {
    updatePrefs({ scene: id })
    const playing = currentAmbient()
    if (prefs.pairSound && playing && playing !== pairsWith) playAmbient(pairsWith, prefs.volume)
  }

  return (
    <Popover
      label="Choose a wallpaper"
      panelClassName="wallpapers"
      trigger={
        <>
          <WindowIcon /> <span className="chip__text">Wallpaper</span>
        </>
      }
    >
      <h2 className="panel-title">Wallpaper</h2>
      <div className="wallpapers__grid">
        {SCENES.map((s) => (
          <button key={s.id} type="button" className="wallpaper" aria-pressed={prefs.scene === s.id} onClick={() => pick(s.id, s.pairsWith)}>
            <span className="wallpaper__thumb">
              <Scene id={s.id} still />
            </span>
            <span className="wallpaper__name">{s.name}</span>
            <span className="wallpaper__sound">Pairs with {SOUND_NAMES[s.pairsWith]}</span>
          </button>
        ))}
      </div>
    </Popover>
  )
}

function Account() {
  const { user, signOut } = useSession()
  const { setSettingsOpen, setHelpOpen } = useDesk()
  if (!user) return null

  return (
    <Popover label="Account" panelClassName="account" trigger={<span className="avatar">{user.name.slice(0, 1).toUpperCase()}</span>}>
      {(close) => (
        <>
          <div className="settings__who">
            <p className="settings__name">{user.name}</p>
            <p className="settings__email">{user.email}</p>
          </div>
          <div className="menu">
            <button
              type="button"
              className="menu__item"
              onClick={() => {
                close()
                setSettingsOpen(true)
              }}
            >
              <GearIcon /> Settings <kbd>,</kbd>
            </button>
            <button
              type="button"
              className="menu__item"
              onClick={() => {
                close()
                setHelpOpen(true)
              }}
            >
              <KeyboardIcon /> Keyboard shortcuts <kbd>?</kbd>
            </button>
          </div>
          <button type="button" className="btn btn--quiet btn--wide" onClick={() => void signOut()}>
            Sign out
          </button>
        </>
      )}
    </Popover>
  )
}

export function TopBar() {
  const buddy = useBuddy()
  return (
    <header className="topbar">
      <p className="wordmark">study with me</p>
      <nav className="topbar__actions" aria-label="Desk controls">
        <WallpaperPicker />
        <button type="button" className="chip" aria-pressed={buddy.open} onClick={() => buddy.setOpen(!buddy.open)}>
          <BuddyIcon /> <span className="chip__text">Study buddy</span>
        </button>
        <Account />
      </nav>
    </header>
  )
}
