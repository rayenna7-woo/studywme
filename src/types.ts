export type SceneId = 'rain' | 'fireside' | 'forest' | 'seaside' | 'library' | 'snow'
export type AmbientId = 'rain' | 'fire' | 'waves' | 'birds'
export type AiProvider = 'groq' | 'gemini'
export type Technique = 'pomodoro' | 'flashcards' | 'feynman' | 'logbook'

export type User = {
  id: string
  name: string
  email: string
}

export type Prefs = {
  scene: SceneId
  technique: Technique
  focusMin: number
  shortMin: number
  longMin: number
  longEvery: number
  volume: number
  aiProvider: AiProvider
  buddyOpen: boolean
  /** Focus minutes per day the logbook counts toward. */
  dailyGoalMin: number
  /** Start the next session on its own when one ends. */
  autoStart: boolean
  /** Show a system notification when a session ends. */
  notify: boolean
  /** Switch the background sound to match a wallpaper when you pick it. */
  pairSound: boolean
  /** The one-time "press ? for shortcuts" tip has been shown. */
  tipsSeen: boolean
  /** Dim the wallpaper and warm the lamp while a focus session runs. */
  dimWhileFocus: boolean
}

export type LeitnerBox = 1 | 2 | 3 | 4 | 5

export type Card = {
  id: string
  front: string
  back: string
  box: LeitnerBox
  due: number
}

export type FeynmanNote = {
  id: string
  concept: string
  explanation: string
  gaps: string
  simplified: string
  updatedAt: number
}

export type ChatMessage = {
  id: string
  role: 'user' | 'buddy'
  text: string
  at: number
  /** A failed request shown in the chat; never sent back to the AI as context. */
  error?: boolean
}

/** Old single-day stats, kept so existing accounts can be migrated into the log. */
export type DayStats = {
  day: string
  focusSessions: number
  focusMinutes: number
}

export type DayLog = {
  focusSessions: number
  focusMinutes: number
  cardsReviewed: number
}

/** Study history keyed by local date, YYYY-MM-DD. */
export type StudyLog = Record<string, DayLog>

export type Task = {
  id: string
  text: string
  done: boolean
  /** Focus sessions finished while this was the task you were working on. */
  sessions?: number
}

export type CardDraft = { front: string; back: string }

/** Whether the server can link Spotify, and whether this user has. */
export type SpotifyStatus = {
  configured: boolean
  connected: boolean
  /** The linked Spotify account's display name. */
  name: string
}

/** A Spotify playlist, as listed from the user's account and kept when they link it to their desk. */
export type SpotifyPlaylist = {
  id: string
  name: string
  /** Cover image URL, or '' when the playlist has none. */
  image: string
  tracks: number
  owner: string
}
