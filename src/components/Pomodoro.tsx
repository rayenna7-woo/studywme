import { useCallback, useEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from 'react'
import { dayKey, dayOf, formatMinutes } from '../lib/log'
import { notify } from '../services/notify'
import { chime } from '../services/sound'
import { useDesk } from '../state/desk'
import { useSession, useUserState } from '../state/session'
import { useToast } from '../state/toast'
import { ExpandIcon, ShrinkIcon } from './icons'
import { TaskList } from './TaskList'

type Mode = 'focus' | 'short' | 'long'

const MODES: { id: Mode; label: string }[] = [
  { id: 'focus', label: 'Focus' },
  { id: 'short', label: 'Short break' },
  { id: 'long', label: 'Long break' },
]

const DONE: Record<Mode, { title: string; body: string }> = {
  focus: { title: 'Focus session done', body: 'Nice work. Take a break.' },
  short: { title: 'Break over', body: 'Ready for the next focus session.' },
  long: { title: 'Long break over', body: 'Ready for the next focus session.' },
}

/** Something restful to do, so a break is a break and not more screen time. */
const BREAK_IDEAS: Record<'short' | 'long', string[]> = {
  short: [
    'Stand up and stretch your arms over your head.',
    'Refill your water glass.',
    'Look at something far away for twenty seconds.',
    'Roll your shoulders and unclench your jaw.',
    'Open a window for some fresh air.',
    'Put the kettle on.',
    'Take five slow breaths.',
    'Tidy one thing on your desk.',
  ],
  long: [
    'Take a short walk, even just around the room.',
    'Have a proper snack away from the desk.',
    'Step outside for a few minutes.',
    'Lie down and rest your eyes.',
    'Message a friend.',
    'Do a few minutes of stretching.',
  ],
}

function breakIdea(mode: 'short' | 'long', round: number): string {
  const list = BREAK_IDEAS[mode]
  return list[round % list.length]
}

function formatTime(seconds: number): string {
  const m = Math.floor(seconds / 60)
  const s = seconds % 60
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
}

export function Pomodoro({ active }: { active: boolean }) {
  const { prefs } = useSession()
  const { log, logFocus, zen, setZen, setFocusing, setTasks } = useDesk()
  const toast = useToast()
  const [mode, setMode] = useState<Mode>('focus')
  // null = untouched, so the clock follows duration changes made in settings
  const [left, setLeft] = useState<number | null>(null)
  const [endsAt, setEndsAt] = useState<number | null>(null)
  const [rounds, setRounds] = useState(0)
  const [announcement, setAnnouncement] = useState('')
  const [task, setTask] = useUserState('pomodoroTask', '')
  const running = endsAt !== null
  const startButton = useRef<HTMLButtonElement>(null)

  const focusing = running && mode === 'focus'
  useEffect(() => setFocusing(focusing), [focusing, setFocusing])
  useEffect(() => () => setFocusing(false), [setFocusing])

  useEffect(() => {
    if (zen) startButton.current?.focus({ preventScroll: true })
  }, [zen])

  const minutesFor = useCallback(
    (m: Mode) => (m === 'focus' ? prefs.focusMin : m === 'short' ? prefs.shortMin : prefs.longMin),
    [prefs.focusMin, prefs.shortMin, prefs.longMin],
  )
  const total = minutesFor(mode) * 60
  const remaining = left ?? total

  // Bumped on every switch, so a tick already queued from the old session can't overwrite the new clock.
  const generation = useRef(0)

  const switchTo = useCallback(
    (m: Mode, start = false) => {
      generation.current++
      setMode(m)
      setLeft(null)
      setEndsAt(start ? Date.now() + minutesFor(m) * 60_000 : null)
    },
    [minutesFor],
  )

  useEffect(() => {
    if (endsAt === null) return
    const mine = generation.current
    const tick = () => {
      if (generation.current === mine) setLeft(Math.max(0, Math.round((endsAt - Date.now()) / 1000)))
    }
    tick()
    const timer = window.setInterval(tick, 250)
    return () => clearInterval(timer)
  }, [endsAt])

  useEffect(() => {
    if (!running || remaining > 0) return
    chime()
    const done = DONE[mode]
    const next = rounds + 1
    const nextBreak = next % prefs.longEvery === 0 ? 'long' : 'short'
    const body = mode === 'focus' ? `${done.body} ${breakIdea(nextBreak, next)}` : done.body
    setAnnouncement(`${done.title}. ${body}`)
    notify(prefs.notify, done.title, mode === 'focus' && task.trim() ? `${task.trim()}: ${body}` : body)
    if (mode === 'focus') {
      const current = task.trim()
      if (current) setTasks((all) => all.map((t) => (!t.done && t.text === current ? { ...t, sessions: (t.sessions ?? 0) + 1 } : t)))
      const before = dayOf(log, dayKey()).focusMinutes
      logFocus(prefs.focusMin)
      const reachedGoal = before < prefs.dailyGoalMin && before + prefs.focusMin >= prefs.dailyGoalMin
      toast(
        reachedGoal
          ? `Daily goal reached: ${formatMinutes(before + prefs.focusMin)} of focus today. Well done.`
          : `${done.title}: ${formatMinutes(prefs.focusMin)} added to your logbook.`,
      )
      setRounds(next)
      switchTo(nextBreak, prefs.autoStart)
    } else {
      switchTo('focus', prefs.autoStart)
    }
  }, [
    running,
    remaining,
    mode,
    rounds,
    task,
    log,
    prefs.dailyGoalMin,
    prefs.focusMin,
    prefs.longEvery,
    prefs.autoStart,
    prefs.notify,
    logFocus,
    setTasks,
    switchTo,
    toast,
  ])

  useEffect(() => {
    const label = MODES.find((m) => m.id === mode)?.label ?? ''
    document.title = running ? `${formatTime(remaining)} ${label} | study with me` : 'study with me'
  }, [running, remaining, mode])

  const toggle = useCallback(() => {
    if (endsAt !== null) {
      setEndsAt(null)
    } else {
      setAnnouncement('')
      setEndsAt(Date.now() + remaining * 1000)
    }
  }, [endsAt, remaining])

  // Space starts and pauses the timer while it's on screen.
  useEffect(() => {
    if (!active && !zen) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== ' ' || e.repeat) return
      const target = e.target as HTMLElement
      if (target.closest('input, textarea, select, button, [contenteditable="true"], dialog')) return
      e.preventDefault()
      toggle()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [active, zen, toggle])

  const skip = () => switchTo(mode === 'focus' ? 'short' : 'focus')

  const onModeKey = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    const step = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0
    if (!step) return
    e.preventDefault()
    const index = (MODES.findIndex((m) => m.id === mode) + step + MODES.length) % MODES.length
    switchTo(MODES[index].id)
    e.currentTarget.querySelectorAll<HTMLButtonElement>('[role="radio"]')[index]?.focus()
  }
  const progress = total > 0 ? Math.min(1, Math.max(0, 1 - remaining / total)) : 0
  const roundInCycle = rounds % prefs.longEvery
  const modeLabel = MODES.find((m) => m.id === mode)?.label

  return (
    <div className={zen ? 'pomodoro is-zen' : 'pomodoro'}>
      <div className="pomodoro__top">
        <div className="segmented" role="radiogroup" aria-label="Timer mode" onKeyDown={onModeKey}>
          {MODES.map((m) => (
            <button
              key={m.id}
              type="button"
              role="radio"
              aria-checked={mode === m.id}
              tabIndex={mode === m.id ? 0 : -1}
              className="segmented__item"
              onClick={() => switchTo(m.id)}
            >
              {m.label}
            </button>
          ))}
        </div>
        <button
          type="button"
          className="icon-btn pomodoro__zen"
          onClick={() => setZen(!zen)}
          aria-label={zen ? 'Leave focus mode' : 'Focus mode: just the clock over your wallpaper'}
          title={zen ? 'Leave focus mode (Esc)' : 'Focus mode (Z)'}
        >
          {zen ? <ShrinkIcon /> : <ExpandIcon />}
        </button>
      </div>

      {zen && (
        <p className="zen__label">
          {modeLabel}
          {task.trim() && mode === 'focus' ? ` · ${task.trim()}` : ''}
        </p>
      )}

      <p className={`clock ${running ? 'is-running' : ''}`} aria-label={`${formatTime(remaining)} left`}>
        {formatTime(remaining)
          .split('')
          .map((ch, i) => (
            <span key={i} className={ch === ':' ? 'clock__colon' : 'clock__digit'}>
              {ch}
            </span>
          ))}
      </p>
      <div className="clock-progress" aria-hidden="true">
        <span style={{ transform: `scaleX(${progress})` }} />
      </div>

      <div className="pomodoro__controls">
        <button ref={startButton} type="button" className="btn btn--lamp btn--big" onClick={toggle}>
          {running ? 'Pause' : remaining < total ? 'Resume' : `Start ${mode === 'focus' ? 'focus' : 'break'}`}
        </button>
        <button type="button" className="btn btn--quiet" onClick={() => switchTo(mode)} disabled={remaining === total && !running}>
          Reset
        </button>
        <button type="button" className="btn btn--quiet" onClick={skip}>
          Skip to {mode === 'focus' ? 'break' : 'focus'}
        </button>
      </div>

      {mode !== 'focus' && (
        <p className="break-idea">
          <span className="break-idea__label">Break idea:</span> {breakIdea(mode, rounds)}
        </p>
      )}

      <div className="pomodoro__footer">
        <label className="field field--inline">
          <span className="field__label">Working on</span>
          <input className="field__input" value={task} onChange={(e) => setTask(e.target.value)} placeholder="Chapter 4 problem set" />
        </label>
        <div className="rounds" aria-label={`${roundInCycle} of ${prefs.longEvery} focus sessions before a long break`}>
          {Array.from({ length: prefs.longEvery }, (_, i) => (
            <span key={i} className={i < roundInCycle ? 'rounds__dot is-done' : 'rounds__dot'} />
          ))}
          <span className="rounds__text">until long break</span>
        </div>
      </div>

      {!zen && <TaskList current={task} onPick={setTask} />}

      <p className="visually-hidden" aria-live="polite">
        {announcement}
      </p>
    </div>
  )
}
