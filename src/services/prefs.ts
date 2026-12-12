import type { Prefs } from '../types'

export const DEFAULT_PREFS: Prefs = {
  scene: 'rain',
  technique: 'pomodoro',
  focusMin: 25,
  shortMin: 5,
  longMin: 15,
  longEvery: 4,
  volume: 0.5,
  aiProvider: 'groq',
  buddyOpen: false,
  dailyGoalMin: 100,
  autoStart: false,
  notify: false,
  pairSound: true,
  tipsSeen: false,
  dimWhileFocus: true,
}

/** Saved prefs over the defaults, so prefs added in later versions get a value. */
export function withDefaults(saved: unknown): Prefs {
  return saved && typeof saved === 'object' ? { ...DEFAULT_PREFS, ...(saved as Partial<Prefs>) } : DEFAULT_PREFS
}
