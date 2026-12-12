import { useState } from 'react'
import { bestStreak, dayKey, dayOf, daysAgo, formatCompact, formatMinutes, lastDays, streak, totals } from '../lib/log'
import { useDesk } from '../state/desk'
import { useSession } from '../state/session'
import type { DayLog, StudyLog } from '../types'

const CHART_DAYS = 14
const HEAT_WEEKS = 12

const weekday = (d: Date) => d.toLocaleDateString(undefined, { weekday: 'short' })
const longDate = (d: Date) => d.toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' })

export function Logbook() {
  const { log, cards } = useDesk()
  const { prefs, updatePrefs } = useSession()
  const [asTable, setAsTable] = useState(false)

  const today = dayOf(log, dayKey())
  const week = lastDays(log, 7)
  const weekMinutes = week.reduce((s, d) => s + d.day.focusMinutes, 0)
  const weekReviews = week.reduce((s, d) => s + d.day.cardsReviewed, 0)
  const daysHitGoal = week.filter((d) => d.day.focusMinutes >= prefs.dailyGoalMin).length
  const all = totals(log)
  const current = streak(log)
  const best = Math.max(bestStreak(log), current)
  const goalShare = Math.min(1, today.focusMinutes / prefs.dailyGoalMin)
  const mastered = cards.filter((c) => c.box >= 4).length

  const setGoal = (raw: string) => {
    const value = Math.round(Number(raw))
    if (Number.isFinite(value) && value >= 10 && value <= 720) updatePrefs({ dailyGoalMin: value })
  }

  return (
    <div className="logbook">
      <div className="tiles">
        <section className="tile tile--goal" aria-labelledby="tile-today">
          <h2 id="tile-today" className="tile__label">
            Today
          </h2>
          <p className="tile__value">
            {today.focusMinutes}
            <span className="tile__unit"> of {prefs.dailyGoalMin} min</span>
          </p>
          <div
            className="goal-bar"
            role="progressbar"
            aria-label="Daily focus goal"
            aria-valuemin={0}
            aria-valuemax={prefs.dailyGoalMin}
            aria-valuenow={Math.min(today.focusMinutes, prefs.dailyGoalMin)}
          >
            <span style={{ transform: `scaleX(${goalShare})` }} />
          </div>
          <p className="tile__note">
            {goalShare >= 1 ? 'Goal reached. Anything more is a bonus.' : `${formatMinutes(prefs.dailyGoalMin - today.focusMinutes)} to go`}
          </p>
        </section>

        <section className="tile" aria-labelledby="tile-streak">
          <h2 id="tile-streak" className="tile__label">
            Streak
          </h2>
          <p className="tile__value">
            {current}
            <span className="tile__unit"> {current === 1 ? 'day' : 'days'}</span>
          </p>
          <p className="tile__note">{best > current ? `Best so far: ${best} days` : current > 0 ? 'Your best yet' : 'Study today to start one'}</p>
        </section>

        <section className="tile" aria-labelledby="tile-week">
          <h2 id="tile-week" className="tile__label">
            Last 7 days
          </h2>
          <p className="tile__value" title={formatMinutes(weekMinutes)}>{formatCompact(weekMinutes)}</p>
          <p className="tile__note">
            Goal met on {daysHitGoal} of 7 days · {weekReviews} {weekReviews === 1 ? 'card' : 'cards'} reviewed
          </p>
        </section>

        <section className="tile" aria-labelledby="tile-all">
          <h2 id="tile-all" className="tile__label">
            All time
          </h2>
          <p className="tile__value" title={formatMinutes(all.focusMinutes)}>{formatCompact(all.focusMinutes)}</p>
          <p className="tile__note">
            {all.focusSessions} focus {all.focusSessions === 1 ? 'session' : 'sessions'} · {mastered} {mastered === 1 ? 'card' : 'cards'} in the weekly boxes
          </p>
        </section>
      </div>

      <section className="chart-block" aria-labelledby="chart-title">
        <div className="chart-block__head">
          <h2 id="chart-title" className="chart-block__title">
            Focus minutes, last {CHART_DAYS} days
          </h2>
          <div className="chart-block__tools">
            <label className="field field--inline goal-field">
              <span className="field__label">Daily goal</span>
              <span className="field__with-unit">
                <input
                  key={prefs.dailyGoalMin}
                  className="field__input"
                  type="number"
                  min={10}
                  max={720}
                  step={5}
                  defaultValue={prefs.dailyGoalMin}
                  onBlur={(e) => setGoal(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') setGoal(e.currentTarget.value)
                  }}
                />
                <span className="field__unit">min</span>
              </span>
            </label>
            <button type="button" className="btn btn--text" onClick={() => setAsTable((t) => !t)} aria-pressed={asTable}>
              {asTable ? 'Show chart' : 'Show as table'}
            </button>
          </div>
        </div>
        {asTable ? <DayTable log={log} /> : <FocusChart log={log} goal={prefs.dailyGoalMin} />}
      </section>

      <section className="chart-block" aria-labelledby="heat-title">
        <h2 id="heat-title" className="chart-block__title">
          Last {HEAT_WEEKS} weeks
        </h2>
        <Heatmap log={log} />
      </section>
    </div>
  )
}

// ---------------------------------------------------------------------------

const W = 640
const H = 200
const PAD = { top: 16, right: 8, bottom: 30, left: 36 }

function niceMax(value: number): number {
  const steps = [30, 60, 90, 120, 180, 240, 300, 360, 480, 600, 720]
  return steps.find((s) => s >= value) ?? Math.ceil(value / 120) * 120
}

function FocusChart({ log, goal }: { log: StudyLog; goal: number }) {
  const [hover, setHover] = useState<number | null>(null)
  const days = lastDays(log, CHART_DAYS)
  const max = niceMax(Math.max(goal, ...days.map((d) => d.day.focusMinutes)))
  const innerW = W - PAD.left - PAD.right
  const innerH = H - PAD.top - PAD.bottom
  const slot = innerW / days.length
  const barW = Math.min(26, slot - 8)
  const y = (v: number) => PAD.top + innerH - (v / max) * innerH
  const ticks = [0, max / 2, max]
  const hovered = hover === null ? null : days[hover]

  return (
    <div className="chart" onPointerLeave={() => setHover(null)}>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Bar chart of focus minutes for the last ${CHART_DAYS} days. Use "Show as table" for the numbers.`}>
        {ticks.map((t) => (
          <g key={t}>
            <line className="chart__grid" x1={PAD.left} x2={W - PAD.right} y1={y(t)} y2={y(t)} />
            <text className="chart__tick" x={PAD.left - 8} y={y(t)} dy="0.32em" textAnchor="end">
              {t}
            </text>
          </g>
        ))}

        {days.map((d, i) => {
          const x = PAD.left + i * slot + (slot - barW) / 2
          const v = d.day.focusMinutes
          const top = y(v)
          const h = PAD.top + innerH - top
          const isToday = i === days.length - 1
          const r = Math.min(4, h, barW / 2)
          return (
            <g key={d.key}>
              {v > 0 && (
                <path
                  className={`chart__bar${isToday ? ' is-today' : ''}${hover === i ? ' is-hover' : ''}`}
                  d={`M${x},${top + h} V${top + r} Q${x},${top} ${x + r},${top} H${x + barW - r} Q${x + barW},${top} ${x + barW},${top + r} V${top + h} Z`}
                />
              )}
              <text className={`chart__day${isToday ? ' is-today' : ''}`} x={x + barW / 2} y={H - 10} textAnchor="middle">
                {isToday ? 'Today' : i % 2 === (days.length - 1) % 2 ? weekday(d.date).slice(0, 2) : ''}
              </text>
              {/* Hit area is the whole column, wider and taller than the bar. */}
              <rect className="chart__hit" x={PAD.left + i * slot} y={PAD.top} width={slot} height={innerH} onPointerEnter={() => setHover(i)} />
            </g>
          )
        })}

        <line className="chart__goal" x1={PAD.left} x2={W - PAD.right} y1={y(goal)} y2={y(goal)} />
        <text className="chart__goal-label" x={W - PAD.right} y={y(goal) - 6} textAnchor="end">
          Goal {goal} min
        </text>
        <line className="chart__axis" x1={PAD.left} x2={W - PAD.right} y1={PAD.top + innerH} y2={PAD.top + innerH} />
      </svg>

      {hovered && hover !== null && (
        <div
          className="chart__tip"
          style={{ left: `${Math.min(86, Math.max(14, ((PAD.left + hover * slot + slot / 2) / W) * 100))}%`, top: `${(y(hovered.day.focusMinutes) / H) * 100}%` }}
        >
          <p className="chart__tip-date">{longDate(hovered.date)}</p>
          <p className="chart__tip-value">{formatMinutes(hovered.day.focusMinutes)} focused</p>
          <p className="chart__tip-meta">
            {hovered.day.focusSessions} {hovered.day.focusSessions === 1 ? 'session' : 'sessions'} · {hovered.day.cardsReviewed} cards
          </p>
        </div>
      )}
    </div>
  )
}

function DayTable({ log }: { log: StudyLog }) {
  const days = lastDays(log, CHART_DAYS).reverse()
  return (
    <div className="day-table-wrap">
      <table className="day-table">
        <thead>
          <tr>
            <th scope="col">Day</th>
            <th scope="col">Focus</th>
            <th scope="col">Sessions</th>
            <th scope="col">Cards reviewed</th>
          </tr>
        </thead>
        <tbody>
          {days.map((d) => (
            <tr key={d.key}>
              <th scope="row">{longDate(d.date)}</th>
              <td>{formatMinutes(d.day.focusMinutes)}</td>
              <td>{d.day.focusSessions}</td>
              <td>{d.day.cardsReviewed}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

// ---------------------------------------------------------------------------

function level(day: DayLog): 0 | 1 | 2 | 3 | 4 {
  const m = day.focusMinutes + day.cardsReviewed // a reviewed card counts about a minute
  if (m === 0) return 0
  if (m < 25) return 1
  if (m < 60) return 2
  if (m < 120) return 3
  return 4
}

function Heatmap({ log }: { log: StudyLog }) {
  // Columns are weeks (Monday first), the last column ends with today.
  const todayDate = daysAgo(0)
  const offset = (todayDate.getDay() + 6) % 7 // days since Monday
  const totalDays = (HEAT_WEEKS - 1) * 7 + offset + 1
  const cells = Array.from({ length: totalDays }, (_, i) => {
    const date = daysAgo(totalDays - 1 - i)
    const key = dayKey(date)
    return { key, date, day: dayOf(log, key) }
  })
  const weeks = Array.from({ length: HEAT_WEEKS }, (_, w) => cells.slice(w * 7, w * 7 + 7))
  const studiedDays = cells.filter((c) => level(c.day) > 0).length

  return (
    <div className="heat">
      <div className="heat__grid" role="img" aria-label={`Study calendar: you studied on ${studiedDays} of the last ${totalDays} days.`}>
        <div className="heat__days" aria-hidden="true">
          <span>Mon</span>
          <span />
          <span>Wed</span>
          <span />
          <span>Fri</span>
          <span />
          <span />
        </div>
        {weeks.map((week, w) => (
          <div key={w} className="heat__week">
            {week.map((c) => (
              <span
                key={c.key}
                className={`heat__cell l${level(c.day)}`}
                title={`${longDate(c.date)}: ${formatMinutes(c.day.focusMinutes)} focused, ${c.day.cardsReviewed} cards`}
              />
            ))}
          </div>
        ))}
      </div>
      <div className="heat__legend" aria-hidden="true">
        <span>Less</span>
        {[0, 1, 2, 3, 4].map((l) => (
          <span key={l} className={`heat__cell l${l}`} />
        ))}
        <span>More</span>
      </div>
    </div>
  )
}
