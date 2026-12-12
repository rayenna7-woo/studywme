import { useState, type FormEvent } from 'react'
import { newId } from '../services/id'
import { useDesk } from '../state/desk'
import { useToast } from '../state/toast'
import type { Task } from '../types'
import { CloseIcon, PencilIcon } from './icons'

const MAX_TASKS = 50

function sessionsLabel(count: number): string {
  return `${count} focus ${count === 1 ? 'session' : 'sessions'}`
}

/** One dot per focus session spent on a task; past four, a number. */
function SessionPips({ count }: { count: number }) {
  return (
    <span className="task__pips" title={sessionsLabel(count)} aria-hidden="true">
      {count <= 4 ? (
        Array.from({ length: count }, (_, i) => <span key={i} className="task__pip" />)
      ) : (
        <>
          <span className="task__pip" />
          {count}
        </>
      )}
    </span>
  )
}

/** A short to-do list beside the timer. Picking a task makes it what you're working on. */
export function TaskList({ current, onPick }: { current: string; onPick: (text: string) => void }) {
  const { tasks, setTasks } = useDesk()
  const toast = useToast()
  const [draft, setDraft] = useState('')
  const [editing, setEditing] = useState<string | null>(null)
  const [editText, setEditText] = useState('')

  const startEdit = (task: Task) => {
    setEditing(task.id)
    setEditText(task.text)
  }

  const saveEdit = (task: Task) => {
    const text = editText.trim()
    setEditing(null)
    if (!text || text === task.text) return
    setTasks((all) => all.map((t) => (t.id === task.id ? { ...t, text } : t)))
    if (task.text === current) onPick(text)
  }
  const doneCount = tasks.filter((t) => t.done).length

  const add = (e: FormEvent) => {
    e.preventDefault()
    const text = draft.trim()
    if (!text) return
    if (tasks.length >= MAX_TASKS) {
      toast(`Your list holds ${MAX_TASKS} tasks. Clear some finished ones first.`)
      return
    }
    setTasks((all) => [...all, { id: newId(), text, done: false }])
    if (!current.trim()) onPick(text)
    setDraft('')
  }

  const toggle = (task: Task) => {
    setTasks((all) => all.map((t) => (t.id === task.id ? { ...t, done: !t.done } : t)))
    if (!task.done && task.text === current) {
      const next = tasks.find((t) => !t.done && t.id !== task.id)
      onPick(next?.text ?? '')
    }
  }

  /** Undo puts back only what was removed, at its old place, so anything added since is kept. */
  const restore = (removed: { task: Task; index: number }[]) =>
    setTasks((all) => {
      const next = all.filter((t) => !removed.some((r) => r.task.id === t.id))
      for (const { task, index } of removed) next.splice(Math.min(index, next.length), 0, task)
      return next
    })

  const remove = (task: Task) => {
    const index = tasks.findIndex((t) => t.id === task.id)
    setTasks((all) => all.filter((t) => t.id !== task.id))
    toast('Task removed.', { label: 'Undo', run: () => restore([{ task, index }]) })
  }

  const clearDone = () => {
    const removed = tasks.map((task, index) => ({ task, index })).filter((r) => r.task.done)
    setTasks((all) => all.filter((t) => !t.done))
    toast(`Cleared ${removed.length} finished ${removed.length === 1 ? 'task' : 'tasks'}.`, { label: 'Undo', run: () => restore(removed) })
  }

  return (
    <section className="tasks" aria-labelledby="tasks-title">
      <div className="tasks__head">
        <h2 id="tasks-title" className="tasks__title">
          Today’s list
        </h2>
        {tasks.length > 0 && (
          <p className="tasks__count">
            {doneCount} of {tasks.length} done
          </p>
        )}
      </div>

      {tasks.length > 0 && (
        <ul className="tasks__list">
          {tasks.map((t) => (
            <li key={t.id} className={`task${t.done ? ' is-done' : ''}${t.text === current && !t.done ? ' is-current' : ''}`}>
              <input type="checkbox" className="task__check" checked={t.done} onChange={() => toggle(t)} aria-label={`Done: ${t.text}`} />
              {editing === t.id ? (
                <input
                  className="field__input task__edit"
                  value={editText}
                  onChange={(e) => setEditText(e.target.value)}
                  onBlur={() => saveEdit(t)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') saveEdit(t)
                    if (e.key === 'Escape') setEditing(null)
                  }}
                  aria-label="Edit task"
                  maxLength={140}
                  autoFocus
                />
              ) : (
                <button
                  type="button"
                  className="task__text"
                  onClick={() => onPick(t.text)}
                  onDoubleClick={() => !t.done && startEdit(t)}
                  disabled={t.done}
                  title={t.done ? undefined : 'Work on this (double-click to edit)'}
                  aria-label={`${t.done ? t.text : `Work on: ${t.text}`}${t.sessions ? ` (${sessionsLabel(t.sessions)})` : ''}`}
                >
                  {t.text}
                  {t.sessions ? <SessionPips count={t.sessions} /> : null}
                </button>
              )}
              {t.text === current && !t.done && editing !== t.id ? <span className="task__now">Now</span> : <span />}
              {!t.done && editing !== t.id && (
                <button type="button" className="task__remove" onClick={() => startEdit(t)} aria-label={`Edit: ${t.text}`}>
                  <PencilIcon />
                </button>
              )}
              <button type="button" className="task__remove" onClick={() => remove(t)} aria-label={`Remove: ${t.text}`}>
                <CloseIcon />
              </button>
            </li>
          ))}
        </ul>
      )}

      <form className="tasks__add" onSubmit={add}>
        <label htmlFor="new-task" className="visually-hidden">
          Add a task
        </label>
        <input
          id="new-task"
          className="field__input"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder={tasks.length ? 'Add another task' : 'What do you want to get through today?'}
          maxLength={140}
        />
        <button type="submit" className="btn btn--quiet" disabled={!draft.trim()}>
          Add
        </button>
        {doneCount > 0 && (
          <button type="button" className="btn btn--text" onClick={clearDone}>
            Clear done
          </button>
        )}
      </form>
    </section>
  )
}
