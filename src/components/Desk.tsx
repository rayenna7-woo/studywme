import { useEffect, useRef, type KeyboardEvent as ReactKeyboardEvent } from 'react'
import { useToast } from '../state/toast'
import { dayKey, dayOf, streak } from '../lib/log'
import { Scene, sceneById } from '../scenes'
import { BuddyProvider, useBuddy } from '../state/buddy'
import { DeskProvider, useDesk } from '../state/desk'
import { useSession } from '../state/session'
import type { Technique } from '../types'
import { Buddy } from './Buddy'
import { Cat } from './Cat'
import { Feynman } from './Feynman'
import { Flashcards } from './Flashcards'
import { Logbook } from './Logbook'
import { Pomodoro } from './Pomodoro'
import { Settings } from './Settings'
import { Shortcuts } from './Shortcuts'
import { SoundBar } from './SoundBar'
import { TopBar } from './TopBar'

/** `extra` is dropped on narrow screens so all four tabs fit without scrolling. */
const TABS: { id: Technique; label: string; extra?: string; key: string }[] = [
  { id: 'pomodoro', label: 'Pomodoro', key: 'p' },
  { id: 'flashcards', label: 'Flashcards', key: 'f' },
  { id: 'feynman', label: 'Feynman', extra: ' notes', key: 'n' },
  { id: 'logbook', label: 'Logbook', key: 'l' },
]

/** A phone or tablet without a mouse: keyboard hints mean nothing there. */
const touchOnly = () => window.matchMedia('(hover: none) and (pointer: coarse)').matches

function Folder() {
  const { prefs, updatePrefs } = useSession()
  const { cards } = useDesk()
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([])
  const activeIndex = Math.max(
    0,
    TABS.findIndex((t) => t.id === prefs.technique),
  )
  const technique = TABS[activeIndex].id
  const dueCount = cards.filter((c) => c.due <= Date.now()).length

  const onTabKey = (e: ReactKeyboardEvent) => {
    const step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0
    if (!step) return
    const next = (activeIndex + step + TABS.length) % TABS.length
    updatePrefs({ technique: TABS[next].id })
    tabRefs.current[next]?.focus()
  }

  return (
    <section className="folder" aria-label="Study techniques">
      <div className="folder__top">
        <div className="folder__tabs" role="tablist" aria-label="Study technique" onKeyDown={onTabKey}>
          {TABS.map((t, i) => (
            <button
              key={t.id}
              ref={(el) => {
                tabRefs.current[i] = el
              }}
              id={`tab-${t.id}`}
              type="button"
              role="tab"
              aria-selected={technique === t.id}
              aria-controls={`panel-${t.id}`}
              tabIndex={technique === t.id ? 0 : -1}
              className="folder__tab"
              onClick={() => updatePrefs({ technique: t.id })}
            >
              {t.label}
              {t.extra && <span className="folder__tab-extra">{t.extra}</span>}
              {t.id === 'flashcards' && dueCount > 0 && (
                <span className="folder__badge" aria-label={`${dueCount} due`}>
                  {dueCount}
                </span>
              )}
            </button>
          ))}
        </div>
        <Cat />
      </div>
      <div className="folder__body">
        <div className="sheet">
          {/* All panels stay mounted so the timer keeps running while you review cards. */}
          <div id="panel-pomodoro" role="tabpanel" aria-labelledby="tab-pomodoro" hidden={technique !== 'pomodoro'}>
            <Pomodoro active={technique === 'pomodoro'} />
          </div>
          <div id="panel-flashcards" role="tabpanel" aria-labelledby="tab-flashcards" hidden={technique !== 'flashcards'}>
            <Flashcards active={technique === 'flashcards'} />
          </div>
          <div id="panel-feynman" role="tabpanel" aria-labelledby="tab-feynman" hidden={technique !== 'feynman'}>
            <Feynman />
          </div>
          <div id="panel-logbook" role="tabpanel" aria-labelledby="tab-logbook" hidden={technique !== 'logbook'}>
            {technique === 'logbook' && <Logbook />}
          </div>
        </div>
      </div>
    </section>
  )
}

function greeting(name: string): string {
  const hour = new Date().getHours()
  const part = hour < 5 ? 'Late night' : hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening'
  return `${part}, ${name.split(' ')[0]}`
}

function isTyping(target: EventTarget | null): boolean {
  return target instanceof HTMLElement && Boolean(target.closest('input, textarea, select, [contenteditable="true"]'))
}

/** Single-key shortcuts for the whole desk. Ignored while typing or when a dialog is open. */
function useDeskShortcuts() {
  const { updatePrefs } = useSession()
  const { zen, setZen, setHelpOpen, setSettingsOpen } = useDesk()
  const buddy = useBuddy()

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && zen) {
        setZen(false)
        return
      }
      if (e.ctrlKey || e.metaKey || e.altKey || isTyping(e.target) || document.querySelector('dialog[open]')) return
      const key = e.key.toLowerCase()
      const tab = TABS.find((t) => t.key === key)
      if (tab) {
        setZen(false)
        updatePrefs({ technique: tab.id })
      } else if (key === 'b') buddy.setOpen(!buddy.open)
      else if (key === 'z') {
        if (!zen) updatePrefs({ technique: 'pomodoro' })
        setZen(!zen)
      } else if (key === '?') setHelpOpen(true)
      else if (key === ',') setSettingsOpen(true)
      else return
      e.preventDefault()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [zen, setZen, setHelpOpen, setSettingsOpen, buddy, updatePrefs])
}

function TodayLine() {
  const { prefs, updatePrefs } = useSession()
  const { log } = useDesk()
  const today = dayOf(log, dayKey())
  const days = streak(log)
  const parts = [
    today.focusSessions === 0 ? 'No focus sessions yet today' : `${today.focusMinutes} of ${prefs.dailyGoalMin} focus minutes today`,
    days > 1 ? `${days}-day streak` : null,
  ].filter(Boolean)
  return (
    <button type="button" className="today today--link" onClick={() => updatePrefs({ technique: 'logbook' })} title="Open the logbook">
      {today.focusMinutes >= prefs.dailyGoalMin && (
        <span className="today__star" aria-hidden="true">
          ★
        </span>
      )}
      {parts.join(' · ')}
    </button>
  )
}

/** Points new people at the shortcuts list, once per account. */
function useFirstVisitTip(seen: boolean, setHelpOpen: (open: boolean) => void) {
  const { updatePrefs } = useSession()
  const toast = useToast()
  const shown = useRef(false)
  useEffect(() => {
    // Left unmarked on touch screens, so it still shows the first time on a computer.
    if (seen || shown.current || touchOnly()) return
    shown.current = true
    const timer = window.setTimeout(() => {
      toast('Tip: press ? any time to see keyboard shortcuts.', {
        label: 'Show me',
        run: () => setHelpOpen(true),
      })
      updatePrefs({ tipsSeen: true })
    }, 1200)
    return () => {
      window.clearTimeout(timer)
      shown.current = false
    }
  }, [seen, toast, setHelpOpen, updatePrefs])
}

function DeskView() {
  const { user, prefs, saveError } = useSession()
  const { zen, focusing, setHelpOpen } = useDesk()
  const scene = sceneById(prefs.scene)
  useDeskShortcuts()
  useFirstVisitTip(prefs.tipsSeen, setHelpOpen)

  return (
    <div
      className={`app${prefs.buddyOpen && !zen ? ' has-buddy' : ''}${zen ? ' is-zen' : ''}${focusing && prefs.dimWhileFocus ? ' is-focusing' : ''}`}
      data-chrome={scene.chrome}
    >
      <Scene id={prefs.scene} />
      <TopBar />
      <main className="workspace">
        <h1 className="greeting">{greeting(user?.name ?? '')}</h1>
        <p className="mood">{scene.mood}</p>
        <Folder />
      </main>
      <Buddy />
      <footer className="deskbar">
        <SoundBar />
        {saveError && (
          <p className="today today--warn" role="alert">
            Not saved: {saveError}
          </p>
        )}
        <TodayLine />
      </footer>
      <Settings />
      <Shortcuts />
    </div>
  )
}

export function Desk() {
  return (
    <DeskProvider>
      <BuddyProvider>
        <DeskView />
      </BuddyProvider>
    </DeskProvider>
  )
}
