import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { BOXES, DAY, downloadText, nextBox, parseCards, relativeDue, toTsv } from '../lib/cards'
import { generateCards } from '../services/ai'
import { useDesk } from '../state/desk'
import { useSession } from '../state/session'
import { useToast } from '../state/toast'
import type { Card, CardDraft } from '../types'

type View = 'review' | 'add' | 'all'
type AddMode = 'one' | 'paste' | 'notes'

export function Flashcards({ active }: { active: boolean }) {
  const { cards, setCards, logReview } = useDesk()
  const [view, setView] = useState<View>('review')
  const [cram, setCram] = useState(false)
  const [flipped, setFlipped] = useState(false)
  const [sessionCount, setSessionCount] = useState(0)

  const now = Date.now()
  const due = cards.filter((c) => c.due <= now).sort((a, b) => a.due - b.due)
  // "Review anyway" walks the whole deck, least-known first, without changing schedules of cards you miss.
  const queue = cram && due.length === 0 ? [...cards].sort((a, b) => a.box - b.box || a.due - b.due) : due
  const current = queue[0]
  const nextDue = cards.length ? Math.min(...cards.map((c) => c.due)) : null

  const grade = (knew: boolean) => {
    if (!current) return
    setCards((all) =>
      all.map((c) => {
        if (c.id !== current.id) return c
        if (!knew) return { ...c, box: 1, due: Date.now() }
        const box = nextBox(c.box)
        return { ...c, box, due: Date.now() + BOXES[box - 1].days * DAY }
      }),
    )
    logReview()
    setSessionCount((n) => n + 1)
    setFlipped(false)
  }

  useEffect(() => {
    if (!active || view !== 'review' || !current) return
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement
      if (target.closest('input, textarea, select, [contenteditable="true"], dialog')) return
      if (e.key === ' ') {
        e.preventDefault()
        setFlipped((f) => !f)
      } else if (flipped && e.key === '1') grade(false)
      else if (flipped && e.key === '2') grade(true)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  const views: [View, string][] = [
    ['review', `Review${due.length ? ` (${due.length})` : ''}`],
    ['add', 'Add cards'],
    ['all', `All cards (${cards.length})`],
  ]

  return (
    <div className="flashcards">
      <div className="flashcards__bar">
        <div className="segmented" role="radiogroup" aria-label="Flashcards view">
          {views.map(([id, label]) => (
            <button key={id} type="button" role="radio" aria-checked={view === id} className="segmented__item" onClick={() => setView(id)}>
              {label}
            </button>
          ))}
        </div>
        {view === 'review' && sessionCount > 0 && <p className="flashcards__count">{sessionCount} reviewed this sitting</p>}
      </div>

      <ol className="boxes" aria-label="Leitner boxes">
        {BOXES.map(({ box, label }) => {
          const count = cards.filter((c) => c.box === box).length
          return (
            <li key={box} className={current?.box === box && view === 'review' ? 'boxes__box is-current' : 'boxes__box'}>
              <span className="boxes__count">{count}</span>
              <span className="boxes__label">{label}</span>
            </li>
          )
        })}
      </ol>

      {view === 'review' &&
        (current ? (
          <div className="review">
            <div className="index-card-stage">
              <button
                key={current.id}
                type="button"
                className={flipped ? 'index-card is-flipped' : 'index-card'}
                onClick={() => setFlipped((f) => !f)}
                aria-label={flipped ? `Answer: ${current.back}. Click to see the question.` : `Question: ${current.front}. Click to see the answer.`}
              >
                <span className="index-card__face index-card__front">
                  <span className="index-card__side">
                    Question <span className="index-card__box">{BOXES[current.box - 1].label}</span>
                  </span>
                  <span className="index-card__text">{current.front}</span>
                </span>
                <span className="index-card__face index-card__back">
                  <span className="index-card__side">Answer</span>
                  <span className="index-card__text">{current.back}</span>
                </span>
              </button>
            </div>
            <div className="review__actions">
              {flipped ? (
                <>
                  <button type="button" className="btn btn--miss" onClick={() => grade(false)}>
                    Missed it <kbd>1</kbd>
                  </button>
                  <button type="button" className="btn btn--got" onClick={() => grade(true)}>
                    Got it <kbd>2</kbd>
                  </button>
                </>
              ) : (
                <button type="button" className="btn btn--lamp" onClick={() => setFlipped(true)}>
                  Show answer <kbd>Space</kbd>
                </button>
              )}
            </div>
            {cram && due.length === 0 && (
              <button type="button" className="btn btn--text" onClick={() => setCram(false)}>
                Stop reviewing ahead
              </button>
            )}
          </div>
        ) : (
          <div className="empty">
            <p className="empty__title">All caught up.</p>
            <p>
              {cards.length
                ? `No cards are due right now. The next one comes back ${relativeDue(nextDue ?? now, now)}.`
                : 'You have no cards yet. Add a few from something you studied today, or paste your notes and let the buddy write them.'}
            </p>
            <div className="empty__actions">
              <button type="button" className="btn btn--lamp" onClick={() => setView('add')}>
                Add cards
              </button>
              {cards.length > 0 && (
                <button type="button" className="btn btn--quiet" onClick={() => setCram(true)}>
                  Review ahead anyway
                </button>
              )}
            </div>
          </div>
        ))}

      {view === 'add' && <AddCards />}
      {view === 'all' && <CardList />}
    </div>
  )
}

// ---------------------------------------------------------------------------

function AddCards() {
  const [mode, setMode] = useState<AddMode>('one')
  const modes: [AddMode, string][] = [
    ['one', 'One card'],
    ['paste', 'Paste a list'],
    ['notes', 'From my notes'],
  ]
  return (
    <div className="add-cards">
      <div className="tabs-inline" role="radiogroup" aria-label="How to add cards">
        {modes.map(([id, label]) => (
          <button key={id} type="button" role="radio" aria-checked={mode === id} className="tabs-inline__item" onClick={() => setMode(id)}>
            {label}
          </button>
        ))}
      </div>
      {mode === 'one' && <AddOne />}
      {mode === 'paste' && <PasteList />}
      {mode === 'notes' && <FromNotes />}
    </div>
  )
}

function AddOne() {
  const { addCards } = useDesk()
  const [front, setFront] = useState('')
  const [back, setBack] = useState('')
  const [status, setStatus] = useState('')

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!front.trim() || !back.trim()) {
      setStatus('Fill in both sides before adding the card.')
      return
    }
    const added = addCards([{ front, back }])
    if (!added) {
      setStatus('A card with that question is already in your deck.')
      return
    }
    setFront('')
    setBack('')
    setStatus('Card added to the daily box.')
  }

  return (
    <form className="add-card" onSubmit={submit}>
      <label className="field">
        <span className="field__label">Question</span>
        <textarea className="field__input field__input--ruled" rows={2} value={front} onChange={(e) => setFront(e.target.value)} placeholder="What does a capacitor store?" />
      </label>
      <label className="field">
        <span className="field__label">Answer</span>
        <textarea
          className="field__input field__input--ruled"
          rows={3}
          value={back}
          onChange={(e) => setBack(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) submit(e)
          }}
          placeholder="Energy, in an electric field between two plates."
        />
      </label>
      <div className="add-card__foot">
        <button type="submit" className="btn btn--lamp">
          Add card <kbd>Ctrl Enter</kbd>
        </button>
        <p className="status" role="status">
          {status}
        </p>
      </div>
    </form>
  )
}

function PasteList() {
  const { addCards } = useDesk()
  const toast = useToast()
  const [text, setText] = useState('')
  const drafts = useMemo(() => parseCards(text), [text])

  const add = () => {
    const added = addCards(drafts)
    const skipped = drafts.length - added
    toast(`${added} ${added === 1 ? 'card' : 'cards'} added${skipped ? `, ${skipped} already in your deck` : ''}.`)
    if (added) setText('')
  }

  return (
    <div className="add-card">
      <label className="field">
        <span className="field__label">One card per line, question and answer split by a tab or " | ". Or Q: and A: lines.</span>
        <textarea
          className="field__input field__input--ruled"
          rows={7}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={'Capital of Australia | Canberra\nQ: What is mitosis?\nA: Cell division that makes two identical cells.'}
        />
      </label>
      <div className="add-card__foot">
        <button type="button" className="btn btn--lamp" onClick={add} disabled={drafts.length === 0}>
          {drafts.length ? `Add ${drafts.length} ${drafts.length === 1 ? 'card' : 'cards'}` : 'Add cards'}
        </button>
        <p className="field__label">Works with columns copied from a spreadsheet, and Anki or Quizlet exports.</p>
      </div>
    </div>
  )
}

function FromNotes() {
  const { prefs, ai } = useSession()
  const { addCards } = useDesk()
  const toast = useToast()
  const [notes, setNotes] = useState('')
  const [drafts, setDrafts] = useState<(CardDraft & { keep: boolean })[]>([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const provider = prefs.aiProvider === 'groq' ? 'Groq' : 'Gemini'

  const generate = async () => {
    setBusy(true)
    setError('')
    try {
      const cards = await generateCards(notes, prefs.aiProvider)
      setDrafts(cards.map((c) => ({ ...c, keep: true })))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong. Try again.')
    } finally {
      setBusy(false)
    }
  }

  const kept = drafts.filter((d) => d.keep)
  const add = () => {
    const added = addCards(kept)
    toast(`${added} ${added === 1 ? 'card' : 'cards'} added to the daily box.`)
    setDrafts([])
    setNotes('')
  }

  if (drafts.length) {
    return (
      <div className="drafts">
        <p className="drafts__intro">
          The buddy wrote {drafts.length} cards. Untick any you don’t want, and fix wording by clicking into a card.
        </p>
        <ul className="drafts__list">
          {drafts.map((d, i) => (
            <li key={i} className={d.keep ? 'draft' : 'draft is-off'}>
              <input
                type="checkbox"
                checked={d.keep}
                aria-label={`Keep card ${i + 1}`}
                onChange={(e) => setDrafts((all) => all.map((x, j) => (j === i ? { ...x, keep: e.target.checked } : x)))}
              />
              <div className="draft__sides">
                <input
                  className="draft__front"
                  value={d.front}
                  aria-label={`Question ${i + 1}`}
                  onChange={(e) => setDrafts((all) => all.map((x, j) => (j === i ? { ...x, front: e.target.value } : x)))}
                />
                <textarea
                  className="draft__back"
                  rows={2}
                  value={d.back}
                  aria-label={`Answer ${i + 1}`}
                  onChange={(e) => setDrafts((all) => all.map((x, j) => (j === i ? { ...x, back: e.target.value } : x)))}
                />
              </div>
            </li>
          ))}
        </ul>
        <div className="add-card__foot">
          <button type="button" className="btn btn--lamp" onClick={add} disabled={kept.length === 0}>
            Add {kept.length} {kept.length === 1 ? 'card' : 'cards'}
          </button>
          <button type="button" className="btn btn--text" onClick={() => setDrafts([])}>
            Back to my notes
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="add-card">
      <label className="field">
        <span className="field__label">Paste lecture notes, a textbook section or a summary</span>
        <textarea
          className="field__input field__input--ruled"
          rows={8}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Photosynthesis turns light energy into chemical energy. It happens in the chloroplasts…"
          maxLength={12000}
        />
      </label>
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      <div className="add-card__foot">
        <button type="button" className="btn btn--lamp" onClick={() => void generate()} disabled={busy || notes.trim().length < 40}>
          {busy ? 'Writing cards…' : 'Make cards with the buddy'}
        </button>
        <p className="field__label">
          {ai[prefs.aiProvider] ? `Uses ${provider}. You review every card before it’s added.` : `${provider} isn’t set up on the server yet.`}
        </p>
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------

function CardList() {
  const { cards, setCards } = useDesk()
  const toast = useToast()
  const [query, setQuery] = useState('')
  const [editing, setEditing] = useState<string | null>(null)

  const q = query.trim().toLowerCase()
  const shown = q ? cards.filter((c) => `${c.front} ${c.back}`.toLowerCase().includes(q)) : cards

  const remove = (card: Card) => {
    const index = cards.findIndex((c) => c.id === card.id)
    setCards((all) => all.filter((c) => c.id !== card.id))
    toast('Card deleted.', {
      label: 'Undo',
      run: () => setCards((all) => [...all.slice(0, index), card, ...all.slice(index)]),
    })
  }

  const save = (id: string, front: string, back: string) => {
    if (!front.trim() || !back.trim()) return
    setCards((all) => all.map((c) => (c.id === id ? { ...c, front: front.trim(), back: back.trim() } : c)))
    setEditing(null)
  }

  return (
    <div className="all-cards">
      <div className="all-cards__bar">
        <label className="field field--inline all-cards__search">
          <span className="field__label">Search</span>
          <input className="field__input" type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Find a card" />
        </label>
        <button
          type="button"
          className="btn btn--quiet"
          disabled={cards.length === 0}
          onClick={() => downloadText('flashcards.tsv', toTsv(cards), 'text/tab-separated-values')}
        >
          Export
        </button>
      </div>
      <ul className="card-list">
        {shown.length === 0 && <li className="card-list__empty">{cards.length ? 'No cards match that search.' : 'No cards yet.'}</li>}
        {shown.map((c) =>
          editing === c.id ? (
            <CardEditor key={c.id} card={c} onSave={save} onCancel={() => setEditing(null)} />
          ) : (
            <li key={c.id} className="card-list__item">
              <div>
                <p className="card-list__front">{c.front}</p>
                <p className="card-list__back">{c.back}</p>
              </div>
              <span className="card-list__box">{BOXES[c.box - 1].label}</span>
              <div className="card-list__actions">
                <button type="button" className="btn btn--text" onClick={() => setEditing(c.id)} aria-label={`Edit card: ${c.front}`}>
                  Edit
                </button>
                <button type="button" className="btn btn--text" onClick={() => remove(c)} aria-label={`Delete card: ${c.front}`}>
                  Delete
                </button>
              </div>
            </li>
          ),
        )}
      </ul>
    </div>
  )
}

function CardEditor({ card, onSave, onCancel }: { card: Card; onSave: (id: string, front: string, back: string) => void; onCancel: () => void }) {
  const [front, setFront] = useState(card.front)
  const [back, setBack] = useState(card.back)
  return (
    <li className="card-list__item card-list__item--editing">
      <form
        className="card-edit"
        onSubmit={(e) => {
          e.preventDefault()
          onSave(card.id, front, back)
        }}
        onKeyDown={(e) => {
          if (e.key === 'Escape') onCancel()
        }}
      >
        <input className="field__input" value={front} onChange={(e) => setFront(e.target.value)} aria-label="Question" autoFocus />
        <textarea className="field__input" rows={2} value={back} onChange={(e) => setBack(e.target.value)} aria-label="Answer" />
        <div className="card-edit__actions">
          <button type="submit" className="btn btn--lamp" disabled={!front.trim() || !back.trim()}>
            Save
          </button>
          <button type="button" className="btn btn--text" onClick={onCancel}>
            Cancel
          </button>
        </div>
      </form>
    </li>
  )
}
