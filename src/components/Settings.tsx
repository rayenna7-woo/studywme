import { useState, type FormEvent } from 'react'
import * as auth from '../services/auth'
import { notificationPermission, requestNotifications } from '../services/notify'
import { discardPending } from '../services/saver'
import { useDesk } from '../state/desk'
import { useSession } from '../state/session'
import { useToast } from '../state/toast'
import type { AiProvider, Prefs } from '../types'
import { Modal } from './Modal'

type Section = 'timer' | 'buddy' | 'account' | 'data'
type NumberPref = 'focusMin' | 'shortMin' | 'longMin' | 'longEvery' | 'dailyGoalMin'

const SECTIONS: [Section, string][] = [
  ['timer', 'Timer'],
  ['buddy', 'Study buddy'],
  ['account', 'Account'],
  ['data', 'Your data'],
]

const TIMER_FIELDS: { key: NumberPref; label: string; min: number; max: number; unit: string }[] = [
  { key: 'focusMin', label: 'Focus', min: 5, max: 120, unit: 'min' },
  { key: 'shortMin', label: 'Short break', min: 1, max: 30, unit: 'min' },
  { key: 'longMin', label: 'Long break', min: 5, max: 60, unit: 'min' },
  { key: 'longEvery', label: 'Long break after', min: 2, max: 8, unit: 'sessions' },
  { key: 'dailyGoalMin', label: 'Daily focus goal', min: 10, max: 720, unit: 'min' },
]

export function Settings() {
  const { settingsOpen, setSettingsOpen } = useDesk()
  const [section, setSection] = useState<Section>('timer')
  return (
    <Modal open={settingsOpen} onClose={() => setSettingsOpen(false)} title="Settings" className="modal--settings">
      <div className="settings-layout">
        <nav className="settings-nav" aria-label="Settings sections">
          {SECTIONS.map(([id, label]) => (
            <button key={id} type="button" className="settings-nav__item" aria-current={section === id ? 'page' : undefined} onClick={() => setSection(id)}>
              {label}
            </button>
          ))}
        </nav>
        <div className="settings-pane">
          {section === 'timer' && <TimerSettings />}
          {section === 'buddy' && <BuddySettings />}
          {section === 'account' && <AccountSettings />}
          {section === 'data' && <DataSettings />}
        </div>
      </div>
    </Modal>
  )
}

function Toggle({ checked, onChange, label, hint }: { checked: boolean; onChange: (v: boolean) => void; label: string; hint: string }) {
  return (
    <label className="toggle">
      <input type="checkbox" role="switch" className="toggle__input" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span className="toggle__track" aria-hidden="true" />
      <span className="toggle__text">
        <span className="toggle__label">{label}</span>
        <span className="toggle__hint">{hint}</span>
      </span>
    </label>
  )
}

function TimerSettings() {
  const { prefs, updatePrefs } = useSession()
  const toast = useToast()
  const permission = notificationPermission()

  const setNumber = (key: NumberPref, raw: string, min: number, max: number) => {
    const value = Number(raw)
    if (!Number.isFinite(value) || raw === '') return
    updatePrefs({ [key]: Math.min(max, Math.max(min, Math.round(value))) } as Partial<Prefs>)
  }

  const setNotify = async (on: boolean) => {
    if (!on) return updatePrefs({ notify: false })
    const granted = await requestNotifications()
    updatePrefs({ notify: granted })
    toast(granted ? 'You’ll get a notification when a session ends.' : 'Notifications are blocked for this site. Allow them in your browser’s site settings.')
  }

  return (
    <div className="settings-section">
      <h3 className="settings-section__title">Session lengths</h3>
      <div className="settings__timer">
        {TIMER_FIELDS.map((f) => (
          <label key={f.key} className="field">
            <span className="field__label">{f.label}</span>
            <span className="field__with-unit">
              <input
                key={prefs[f.key]}
                className="field__input"
                type="number"
                inputMode="numeric"
                min={f.min}
                max={f.max}
                defaultValue={prefs[f.key]}
                onBlur={(e) => setNumber(f.key, e.target.value, f.min, f.max)}
              />
              <span className="field__unit">{f.unit}</span>
            </span>
          </label>
        ))}
      </div>

      <h3 className="settings-section__title">When a session ends</h3>
      <div className="toggles">
        <Toggle
          checked={prefs.autoStart}
          onChange={(v) => updatePrefs({ autoStart: v })}
          label="Start the next session on its own"
          hint="Breaks and focus sessions follow each other without a click."
        />
        <Toggle
          checked={prefs.notify && permission === 'granted'}
          onChange={(v) => void setNotify(v)}
          label="Notify me"
          hint={permission === 'unsupported' ? 'This browser doesn’t support notifications.' : 'Shows a system notification if this tab is in the background.'}
        />
        <Toggle
          checked={prefs.pairSound}
          onChange={(v) => updatePrefs({ pairSound: v })}
          label="Match the sound to the wallpaper"
          hint="If a background sound is playing, switching wallpaper switches it too: rain, fire, waves or birds."
        />
      </div>

      <h3 className="settings-section__title">While you focus</h3>
      <div className="toggles">
        <Toggle
          checked={prefs.dimWhileFocus}
          onChange={(v) => updatePrefs({ dimWhileFocus: v })}
          label="Dim the room"
          hint="The wallpaper darkens and the desk lamp warms up while a focus session runs."
        />
      </div>
    </div>
  )
}

function BuddySettings() {
  const { prefs, updatePrefs, ai } = useSession()
  return (
    <div className="settings-section">
      <h3 className="settings-section__title">Which AI answers</h3>
      <div className="provider-cards" role="radiogroup" aria-label="AI provider">
        {(['groq', 'gemini'] as AiProvider[]).map((p) => (
          <button key={p} type="button" role="radio" aria-checked={prefs.aiProvider === p} className="provider-card" onClick={() => updatePrefs({ aiProvider: p })}>
            <span className="provider-card__name">{p === 'groq' ? 'Groq' : 'Gemini'}</span>
            <span className="provider-card__desc">{p === 'groq' ? 'Very fast replies from open models like Llama.' : 'Google’s models; good with long notes.'}</span>
            <span className={ai[p] ? 'provider-card__state is-ready' : 'provider-card__state'}>{ai[p] ? 'Ready' : 'No key on the server'}</span>
          </button>
        ))}
      </div>
      <p className="settings-section__note">
        Keys live on the server in <code>.env</code> (<code>GROQ_API_KEY</code>, <code>GEMINI_API_KEY</code>) and never reach your browser. Both have free tiers.
      </p>
    </div>
  )
}

function AccountSettings() {
  const { user, rename } = useSession()
  const toast = useToast()
  const [name, setName] = useState(user?.name ?? '')
  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const changePassword = async (e: FormEvent) => {
    e.preventDefault()
    setError('')
    setBusy(true)
    try {
      await auth.changePassword(current, next)
      setCurrent('')
      setNext('')
      toast('Password changed. Other devices were signed out.')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong. Try again.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="settings-section">
      <h3 className="settings-section__title">Profile</h3>
      <p className="settings-section__note">Signed in as {user?.email}</p>
      <form
        className="inline-form"
        onSubmit={(e) => {
          e.preventDefault()
          rename(name)
          toast('Name saved.')
        }}
      >
        <label className="field">
          <span className="field__label">Display name</span>
          <input className="field__input" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} autoComplete="name" />
        </label>
        <button type="submit" className="btn btn--quiet" disabled={!name.trim() || name.trim() === user?.name}>
          Save
        </button>
      </form>

      <h3 className="settings-section__title">Change password</h3>
      <form className="stack-form" onSubmit={(e) => void changePassword(e)}>
        <label className="field">
          <span className="field__label">Current password</span>
          <input className="field__input" type="password" value={current} onChange={(e) => setCurrent(e.target.value)} autoComplete="current-password" />
        </label>
        <label className="field">
          <span className="field__label">New password (at least 8 characters)</span>
          <input className="field__input" type="password" value={next} onChange={(e) => setNext(e.target.value)} autoComplete="new-password" minLength={8} />
        </label>
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
        <div>
          <button type="submit" className="btn btn--quiet" disabled={busy || !current || next.length < 8}>
            {busy ? 'Changing…' : 'Change password'}
          </button>
        </div>
      </form>
    </div>
  )
}

function DataSettings() {
  const { signOut } = useSession()
  const [confirming, setConfirming] = useState(false)
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const remove = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      await auth.deleteAccount(password)
      discardPending() // nothing left to save to
      await signOut()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong. Try again.')
      setBusy(false)
    }
  }

  return (
    <div className="settings-section">
      <h3 className="settings-section__title">Download a copy</h3>
      <p className="settings-section__note">Everything saved to your account (settings, cards, notes, tasks, chat and logbook) as one JSON file.</p>
      <div>
        <a className="btn btn--quiet" href={auth.EXPORT_URL} download>
          Download my data
        </a>
      </div>

      <h3 className="settings-section__title settings-section__title--danger">Delete account</h3>
      {confirming ? (
        <form className="stack-form danger-zone" onSubmit={(e) => void remove(e)}>
          <p>This removes your account and everything in it, right away. It can’t be undone.</p>
          <label className="field">
            <span className="field__label">Type your password to confirm</span>
            <input className="field__input" type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" autoFocus />
          </label>
          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}
          <div className="danger-zone__actions">
            <button type="submit" className="btn btn--danger" disabled={busy || !password}>
              {busy ? 'Deleting…' : 'Delete my account'}
            </button>
            <button type="button" className="btn btn--text" onClick={() => setConfirming(false)}>
              Keep my account
            </button>
          </div>
        </form>
      ) : (
        <>
          <p className="settings-section__note">Removes your account, cards, notes and history from the server.</p>
          <div>
            <button type="button" className="btn btn--quiet btn--danger-outline" onClick={() => setConfirming(true)}>
              Delete account…
            </button>
          </div>
        </>
      )}
    </div>
  )
}
