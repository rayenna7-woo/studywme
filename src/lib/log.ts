import type { DayLog, DayStats, StudyLog } from '../types'

const KEEP_DAYS = 400

export const EMPTY_DAY: DayLog = { focusSessions: 0, focusMinutes: 0, cardsReviewed: 0 }

/** Local calendar date as YYYY-MM-DD. */
export function dayKey(date = new Date()): string {
  return date.toLocaleDateString('en-CA')
}

export function daysAgo(n: number, from = new Date()): Date {
  const d = new Date(from)
  d.setHours(12, 0, 0, 0) // noon avoids DST edges when stepping by days
  d.setDate(d.getDate() - n)
  return d
}

export function dayOf(log: StudyLog, key: string): DayLog {
  return { ...EMPTY_DAY, ...log[key] }
}

function studied(day: DayLog | undefined): boolean {
  return Boolean(day && (day.focusSessions > 0 || day.cardsReviewed > 0))
}

/** Consecutive days with any study. Today counts if done, but an empty today doesn't break the streak yet. */
export function streak(log: StudyLog): number {
  let count = 0
  let i = studied(log[dayKey()]) ? 0 : 1
  while (studied(log[dayKey(daysAgo(i))])) {
    count++
    i++
  }
  return count
}

export function bestStreak(log: StudyLog): number {
  const days = Object.keys(log).filter((k) => studied(log[k])).sort()
  let best = 0
  let run = 0
  let prev: number | null = null
  for (const key of days) {
    const t = new Date(`${key}T12:00:00`).getTime()
    run = prev !== null && Math.round((t - prev) / 86_400_000) === 1 ? run + 1 : 1
    best = Math.max(best, run)
    prev = t
  }
  return best
}

export function lastDays(log: StudyLog, n: number): { key: string; date: Date; day: DayLog }[] {
  return Array.from({ length: n }, (_, i) => {
    const date = daysAgo(n - 1 - i)
    const key = dayKey(date)
    return { key, date, day: dayOf(log, key) }
  })
}

export function totals(log: StudyLog): DayLog {
  return Object.values(log).reduce(
    (sum, d) => ({
      focusSessions: sum.focusSessions + (d.focusSessions ?? 0),
      focusMinutes: sum.focusMinutes + (d.focusMinutes ?? 0),
      cardsReviewed: sum.cardsReviewed + (d.cardsReviewed ?? 0),
    }),
    EMPTY_DAY,
  )
}

export function addToDay(log: StudyLog, patch: Partial<DayLog>): StudyLog {
  const key = dayKey()
  const day = dayOf(log, key)
  const next: StudyLog = {
    ...log,
    [key]: {
      focusSessions: day.focusSessions + (patch.focusSessions ?? 0),
      focusMinutes: day.focusMinutes + (patch.focusMinutes ?? 0),
      cardsReviewed: day.cardsReviewed + (patch.cardsReviewed ?? 0),
    },
  }
  return prune(next)
}

function prune(log: StudyLog): StudyLog {
  const keys = Object.keys(log)
  if (keys.length <= KEEP_DAYS) return log
  const cutoff = dayKey(daysAgo(KEEP_DAYS))
  return Object.fromEntries(Object.entries(log).filter(([k]) => k >= cutoff))
}

/** Accounts made before the log existed only have today's stats. */
export function fromLegacyStats(stats: unknown): StudyLog {
  const s = stats as Partial<DayStats> | undefined
  if (!s?.day || !s.focusSessions) return {}
  return { [s.day]: { focusSessions: s.focusSessions, focusMinutes: s.focusMinutes ?? 0, cardsReviewed: 0 } }
}

export function formatMinutes(min: number): string {
  if (min < 60) return `${min} min`
  const h = Math.floor(min / 60)
  const m = min % 60
  return m ? `${h} h ${m} min` : `${h} h`
}

/** Short form for tight spaces: "45m", "8h 20m". */
export function formatCompact(min: number): string {
  if (min < 60) return `${min}m`
  const h = Math.floor(min / 60)
  const m = min % 60
  return m ? `${h}h ${m}m` : `${h}h`
}
