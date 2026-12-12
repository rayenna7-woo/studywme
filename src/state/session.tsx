import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import * as auth from '../services/auth'
import { DEFAULT_PREFS, withDefaults } from '../services/prefs'
import { discardPending, flush, queueSave, setSaveErrorHandler } from '../services/saver'
import type { AiProvider, Prefs, SpotifyStatus, User } from '../types'

type Status = 'loading' | 'ready' | 'offline'

type SessionValue = {
  status: Status
  user: User | null
  prefs: Prefs
  /** Which AI providers the server has a key for. */
  ai: Record<AiProvider, boolean>
  /** Whether the server can link Spotify and whether this user has. */
  spotify: SpotifyStatus
  setSpotify: (status: SpotifyStatus) => void
  /** Set when a save to the server failed; cleared by the next successful action. */
  saveError: string
  retry: () => void
  /** Like retry, but stays on the current screen unless the server answers. */
  recheck: () => void
  updatePrefs: (patch: Partial<Prefs>) => void
  signIn: (email: string, password: string) => Promise<void>
  signUp: (name: string, email: string, password: string) => Promise<void>
  signOut: () => Promise<void>
  rename: (name: string) => void
  /** The user's saved data, kept current as it changes. Used by useUserState. */
  savedData: SavedData
}

type SavedData = {
  has: (name: string) => boolean
  get: (name: string) => unknown
  remember: (name: string, value: unknown) => void
}

const SessionContext = createContext<SessionValue | null>(null)
const NO_AI: Record<AiProvider, boolean> = { groq: false, gemini: false }
const NO_SPOTIFY: SpotifyStatus = { configured: false, connected: false, name: '' }

export function SessionProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<Status>('loading')
  const [user, setUser] = useState<User | null>(null)
  const [prefs, setPrefs] = useState<Prefs>(DEFAULT_PREFS)
  const [ai, setAi] = useState(NO_AI)
  const [spotify, setSpotify] = useState(NO_SPOTIFY)
  const [saveError, setSaveError] = useState('')
  const dataCache = useRef<Record<string, unknown>>({})

  const apply = useCallback((session: auth.SessionData) => {
    dataCache.current = session.data
    setUser(session.user)
    setPrefs(withDefaults(session.data.prefs))
    setAi(session.ai)
    setSpotify(session.spotify ?? NO_SPOTIFY)
    setSaveError('')
    setStatus('ready')
  }, [])

  const load = useCallback(() => {
    auth.fetchSession().then(apply, () => setStatus('offline'))
  }, [apply])

  const retry = useCallback(() => {
    setStatus('loading')
    load()
  }, [load])

  const savedData = useMemo<SavedData>(
    () => ({
      has: (name) => Object.hasOwn(dataCache.current, name),
      get: (name) => dataCache.current[name],
      remember: (name, value) => {
        dataCache.current[name] = value
      },
    }),
    [],
  )

  useEffect(load, [load])
  useEffect(
    () =>
      setSaveErrorHandler((message, status) => {
        setSaveError(message)
        // The session expired or was ended elsewhere (password change): go back to sign-in.
        if (status === 401) {
          discardPending()
          load()
        }
      }),
    [load],
  )

  const updatePrefs = useCallback((patch: Partial<Prefs>) => {
    setPrefs((current) => {
      const next = { ...current, ...patch }
      queueSave('prefs', next)
      return next
    })
  }, [])

  const rename = useCallback(
    (name: string) => {
      if (!user || !name.trim() || name.trim() === user.name) return
      auth.renameUser(name).then(
        (updated) => setUser(updated),
        (err: Error) => setSaveError(err.message),
      )
    },
    [user],
  )

  const value = useMemo<SessionValue>(
    () => ({
      status,
      user,
      prefs,
      ai,
      spotify,
      setSpotify,
      saveError,
      retry,
      recheck: load,
      updatePrefs,
      rename,
      savedData,
      signIn: async (email, password) => apply(await auth.signIn(email, password)),
      signUp: async (name, email, password) => apply(await auth.signUp(name, email, password)),
      signOut: async () => {
        await flush()
        discardPending()
        await auth.signOut().catch(() => {})
        apply({ user: null, data: {}, ai, spotify: { ...NO_SPOTIFY, configured: spotify.configured } })
      },
    }),
    [status, user, prefs, ai, spotify, saveError, retry, load, updatePrefs, rename, savedData, apply],
  )

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>
}

export function useSession(): SessionValue {
  const value = useContext(SessionContext)
  if (!value) throw new Error('useSession must be used inside SessionProvider')
  return value
}

/** State saved to the signed-in user's account (cards, notes, chat, stats). */
export function useUserState<T>(name: string, initial: T | (() => T)) {
  const { savedData } = useSession()
  const [value, setValue] = useState<T>(() => {
    if (savedData.has(name)) return savedData.get(name) as T
    return typeof initial === 'function' ? (initial as () => T)() : initial
  })
  // Starts as whatever we began with, so untouched defaults are never written to the server.
  const lastSaved = useRef<unknown>(value)

  useEffect(() => {
    // Keep the cache current so a component that remounts (switching techniques) starts from the latest value.
    savedData.remember(name, value)
    if (Object.is(value, lastSaved.current)) return
    lastSaved.current = value
    queueSave(name, value)
  }, [savedData, name, value])

  return [value, setValue] as const
}
