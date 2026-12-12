import { useState } from 'react'
import { downloadText } from '../lib/cards'
import { newId } from '../services/id'
import { useBuddy } from '../state/buddy'
import { useUserState } from '../state/session'
import type { FeynmanNote } from '../types'

type Field = 'concept' | 'explanation' | 'gaps' | 'simplified'

const STEPS: { field: Field; title: string; hint: string; rows: number; placeholder: string }[] = [
  {
    field: 'concept',
    title: 'Name the concept',
    hint: 'One topic, small enough to explain in a few minutes.',
    rows: 1,
    placeholder: 'How a transistor works as a switch',
  },
  {
    field: 'explanation',
    title: 'Explain it to a 12-year-old',
    hint: 'Plain words, no jargon. If you need a technical term, explain it too.',
    rows: 6,
    placeholder: 'A transistor is like a tap for electricity…',
  },
  {
    field: 'gaps',
    title: 'Mark where you got stuck',
    hint: 'Where did you hand-wave or reach for your notes? Those are what you study next.',
    rows: 3,
    placeholder: "I'm not sure why a small current controls a big one.",
  },
  {
    field: 'simplified',
    title: 'Rewrite it simpler',
    hint: 'Fill the gaps from your course material, then explain it again in fewer words.',
    rows: 4,
    placeholder: 'Shorter, clearer version…',
  },
]

function blankNote(): FeynmanNote {
  return { id: newId(), concept: '', explanation: '', gaps: '', simplified: '', updatedAt: Date.now() }
}

export function Feynman() {
  const [notes, setNotes] = useUserState<FeynmanNote[]>('feynman', () => [blankNote()])
  const [activeId, setActiveId] = useState(() => notes[0]?.id ?? '')
  const buddy = useBuddy()
  const note = notes.find((n) => n.id === activeId) ?? notes[0]

  const update = (field: Field, value: string) =>
    setNotes((all) => all.map((n) => (n.id === note.id ? { ...n, [field]: value, updatedAt: Date.now() } : n)))

  const addNote = () => {
    const fresh = blankNote()
    setNotes((all) => [fresh, ...all])
    setActiveId(fresh.id)
  }

  const deleteNote = () => {
    const rest = notes.filter((n) => n.id !== note.id)
    const next = rest.length ? rest : [blankNote()]
    setNotes(next)
    setActiveId(next[0].id)
  }

  const askForGaps = () => {
    const topic = note.concept.trim() || 'this concept'
    void buddy.send(
      `Here's my explanation of ${topic}. Point out anything wrong, vague, or full of jargon, and ask me one question that tests whether I really understand it.\n\n${note.explanation.trim()}`,
    )
  }

  if (!note) return null

  const noteText = () => [note.explanation, note.simplified].map((t) => t.trim()).filter(Boolean).join('\n\n')

  const askForCards = () => {
    const topic = note.concept.trim() || 'this topic'
    void buddy.send(`Make 5 to 8 flashcards about ${topic} from my notes below, as Q: and A: lines.\n\n${noteText()}`)
  }

  const askForQuiz = () => {
    const topic = note.concept.trim() || 'this topic'
    void buddy.send(
      `Quiz me on ${topic}, one question at a time. Start with an easy one, get harder as I answer correctly, and focus on what I marked as gaps: ${note.gaps.trim() || 'nothing marked yet'}.`,
    )
  }

  const download = () => {
    const title = note.concept.trim() || 'Untitled note'
    const body = STEPS.slice(1)
      .map((step) => `## ${step.title}\n\n${note[step.field].trim() || '(empty)'}`)
      .join('\n\n')
    const safe = title.replace(/[^\w\- ]+/g, '').trim().slice(0, 60) || 'note'
    downloadText(`${safe}.md`, `# ${title}\n\n${body}\n`, 'text/markdown')
  }

  const hasContent = Boolean(noteText())
  const edited = new Date(note.updatedAt).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })


  return (
    <div className="feynman">
      <div className="feynman__bar">
        <label className="field field--inline">
          <span className="field__label">Note</span>
          <select className="field__input field__select" value={note.id} onChange={(e) => setActiveId(e.target.value)}>
            {notes.map((n) => (
              <option key={n.id} value={n.id}>
                {n.concept.trim() || 'Untitled note'}
              </option>
            ))}
          </select>
        </label>
        <button type="button" className="btn btn--quiet" onClick={addNote}>
          New note
        </button>
        <button type="button" className="btn btn--text" onClick={deleteNote}>
          Delete
        </button>
      </div>

      <ol className="steps">
        {STEPS.map((step, i) => (
          <li key={step.field} className="steps__item">
            <span className="steps__num" aria-hidden="true">
              {i + 1}
            </span>
            <div className="steps__body">
              <label htmlFor={`${note.id}-${step.field}`} className="steps__title">
                {step.title}
              </label>
              <p className="steps__hint" id={`${note.id}-${step.field}-hint`}>
                {step.hint}
              </p>
              {step.rows === 1 ? (
                <input
                  id={`${note.id}-${step.field}`}
                  aria-describedby={`${note.id}-${step.field}-hint`}
                  className="field__input"
                  value={note[step.field]}
                  onChange={(e) => update(step.field, e.target.value)}
                  placeholder={step.placeholder}
                />
              ) : (
                <textarea
                  id={`${note.id}-${step.field}`}
                  aria-describedby={`${note.id}-${step.field}-hint`}
                  className="field__input field__input--ruled"
                  rows={step.rows}
                  value={note[step.field]}
                  onChange={(e) => update(step.field, e.target.value)}
                  placeholder={step.placeholder}
                />
              )}
              {step.field === 'explanation' && (
                <button type="button" className="btn btn--quiet steps__ask" onClick={askForGaps} disabled={!note.explanation.trim()}>
                  Ask buddy to check my explanation
                </button>
              )}
            </div>
          </li>
        ))}
      </ol>

      <div className="feynman__tools">
        <p className="feynman__edited">Saved · edited {edited}</p>
        <div className="feynman__actions">
          <button type="button" className="btn btn--quiet" onClick={askForQuiz} disabled={!note.concept.trim() && !hasContent}>
            Quiz me on this
          </button>
          <button type="button" className="btn btn--quiet" onClick={askForCards} disabled={!hasContent}>
            Make flashcards from it
          </button>
          <button type="button" className="btn btn--text" onClick={download} disabled={!note.concept.trim() && !hasContent}>
            Download
          </button>
        </div>
      </div>
    </div>
  )
}
