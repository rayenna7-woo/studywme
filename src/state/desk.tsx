import { createContext, useCallback, useContext, useMemo, useState, type Dispatch, type ReactNode, type SetStateAction } from 'react'
import { newCard, starterCards } from '../lib/cards'
import { addToDay, fromLegacyStats } from '../lib/log'
import type { Card, CardDraft, StudyLog, Task } from '../types'
import { useSession, useUserState } from './session'

/** Data more than one part of the desk reads or changes: the buddy adds cards, the timer and cards write the log. */
type DeskValue = {
  cards: Card[]
  setCards: Dispatch<SetStateAction<Card[]>>
  /** Adds new cards to the daily box, skipping any whose question is already in the deck. Returns how many were added. */
  addCards: (drafts: CardDraft[]) => number
  log: StudyLog
  logFocus: (minutes: number) => void
  logReview: () => void
  tasks: Task[]
  setTasks: Dispatch<SetStateAction<Task[]>>
  /** Full-screen focus mode: just the clock over the wallpaper. */
  zen: boolean
  setZen: (zen: boolean) => void
  /** A focus session is counting down right now. */
  focusing: boolean
  setFocusing: (focusing: boolean) => void
  helpOpen: boolean
  setHelpOpen: (open: boolean) => void
  settingsOpen: boolean
  setSettingsOpen: (open: boolean) => void
}

const DeskContext = createContext<DeskValue | null>(null)

export function DeskProvider({ children }: { children: ReactNode }) {
  const { savedData } = useSession()
  const [cards, setCards] = useUserState<Card[]>('cards', starterCards)
  const [log, setLog] = useUserState<StudyLog>('log', () => fromLegacyStats(savedData.get('stats')))
  const [tasks, setTasks] = useUserState<Task[]>('tasks', [])
  const [zen, setZen] = useState(false)
  const [focusing, setFocusing] = useState(false)
  const [helpOpen, setHelpOpen] = useState(false)
  const [settingsOpen, setSettingsOpen] = useState(false)

  const addCards = useCallback(
    (drafts: CardDraft[]) => {
      const seen = new Set(cards.map((c) => c.front.trim().toLowerCase()))
      const fresh = drafts.filter((d) => {
        const key = d.front.trim().toLowerCase()
        if (!key || !d.back.trim() || seen.has(key)) return false
        seen.add(key)
        return true
      })
      if (fresh.length) setCards((all) => [...all, ...fresh.map(newCard)])
      return fresh.length
    },
    [cards, setCards],
  )

  const logFocus = useCallback((minutes: number) => setLog((l) => addToDay(l, { focusSessions: 1, focusMinutes: minutes })), [setLog])
  const logReview = useCallback(() => setLog((l) => addToDay(l, { cardsReviewed: 1 })), [setLog])

  const value = useMemo<DeskValue>(
    () => ({ cards, setCards, addCards, log, logFocus, logReview, tasks, setTasks, zen, setZen, focusing, setFocusing, helpOpen, setHelpOpen, settingsOpen, setSettingsOpen }),
    [cards, setCards, addCards, log, logFocus, logReview, tasks, setTasks, zen, focusing, helpOpen, settingsOpen],
  )

  return <DeskContext.Provider value={value}>{children}</DeskContext.Provider>
}

export function useDesk(): DeskValue {
  const value = useContext(DeskContext)
  if (!value) throw new Error('useDesk must be used inside DeskProvider')
  return value
}
