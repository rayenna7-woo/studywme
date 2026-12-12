import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react'
import { parseCards } from '../lib/cards'
import { useBuddy } from '../state/buddy'
import { useDesk } from '../state/desk'
import { useSession } from '../state/session'
import { useToast } from '../state/toast'
import type { ChatMessage } from '../types'
import { CardsIcon, CloseIcon, CopyIcon } from './icons'
import { RichText } from './RichText'

const STARTERS = [
  'Quiz me on what I studied today',
  'Explain recursion like I’m new to it',
  'Make 5 flashcards about the water cycle',
  'Help me plan a 2-hour study session',
]

function BuddyMessage({ message, isLast }: { message: ChatMessage; isLast: boolean }) {
  const { addCards } = useDesk()
  const { retry, thinking } = useBuddy()
  const toast = useToast()
  const [added, setAdded] = useState(false)
  const drafts = message.error ? [] : parseCards(message.text, { qaOnly: true })

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(message.text)
      toast('Copied.')
    } catch {
      toast('Couldn’t copy. Select the text and copy it instead.')
    }
  }

  const add = () => {
    const count = addCards(drafts)
    setAdded(true)
    toast(count ? `${count} ${count === 1 ? 'card' : 'cards'} added to your flashcards.` : 'Those cards are already in your deck.')
  }

  return (
    <li className={message.error ? 'msg msg--buddy msg--error' : 'msg msg--buddy'}>
      <span className="msg__who">{message.error ? 'Couldn’t answer' : 'Buddy'}</span>
      <div className="msg__text">
        {message.error ? message.text : <RichText text={message.text} />}
      </div>
      {message.error && isLast && (
        <div className="msg__tools">
          <button type="button" className="msg__tool msg__tool--cards" onClick={() => void retry()} disabled={thinking}>
            Try again
          </button>
        </div>
      )}
      {!message.error && (
        <div className="msg__tools">
          {drafts.length > 0 && (
            <button type="button" className="msg__tool msg__tool--cards" onClick={add} disabled={added}>
              <CardsIcon /> {added ? 'Added' : `Add ${drafts.length} ${drafts.length === 1 ? 'card' : 'cards'}`}
            </button>
          )}
          <button type="button" className="msg__tool" onClick={() => void copy()} aria-label="Copy this reply">
            <CopyIcon /> Copy
          </button>
        </div>
      )}
    </li>
  )
}

export function Buddy() {
  const { open, setOpen, messages, thinking, send, clear } = useBuddy()
  const { prefs, ai } = useSession()
  const [draft, setDraft] = useState('')
  const log = useRef<HTMLOListElement>(null)
  const input = useRef<HTMLTextAreaElement>(null)
  const provider = prefs.aiProvider === 'groq' ? 'Groq' : 'Gemini'

  useEffect(() => {
    log.current?.scrollTo({ top: log.current.scrollHeight })
  }, [messages, thinking])

  useEffect(() => {
    if (open) input.current?.focus({ preventScroll: true })
  }, [open])

  const submit = (e?: FormEvent) => {
    e?.preventDefault()
    if (!draft.trim() || thinking) return
    void send(draft)
    setDraft('')
  }

  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      submit()
    }
    if (e.key === 'Escape') setOpen(false)
  }

  return (
    <aside className={open ? 'buddy paper is-open' : 'buddy paper'} aria-label="Study buddy" inert={!open}>
      <header className="buddy__head">
        <div>
          <h2 className="buddy__title">Study buddy</h2>
          <p className="buddy__status">{ai[prefs.aiProvider] ? `Answering with ${provider}` : `${provider} isn't set up on the server yet`}</p>
        </div>
        <button type="button" className="icon-btn" onClick={() => setOpen(false)} aria-label="Close study buddy">
          <CloseIcon />
        </button>
      </header>

      <ol className="buddy__log" ref={log} aria-live="polite">
        {messages.length === 0 && (
          <li className="buddy__empty">
            <p>Ask about anything you’re studying, or start with one of these:</p>
            <div className="buddy__starters">
              {STARTERS.map((s) => (
                <button key={s} type="button" className="starter" onClick={() => void send(s)}>
                  {s}
                </button>
              ))}
            </div>
          </li>
        )}
        {messages.map((m, i) =>
          m.role === 'buddy' ? (
            <BuddyMessage key={m.id} message={m} isLast={i === messages.length - 1} />
          ) : (
            <li key={m.id} className="msg msg--user">
              <p className="msg__text">{m.text}</p>
            </li>
          ),
        )}
        {thinking && (
          <li className="msg msg--buddy">
            <span className="msg__who">Buddy</span>
            <p className="msg__text msg__thinking">Thinking</p>
          </li>
        )}
      </ol>

      <form className="buddy__compose" onSubmit={submit}>
        <label htmlFor="buddy-input" className="visually-hidden">
          Message your study buddy
        </label>
        <textarea
          id="buddy-input"
          ref={input}
          rows={2}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={onKeyDown}
          placeholder="Ask a question. Enter sends, Shift+Enter adds a line."
          className="buddy__input"
        />
        <div className="buddy__compose-row">
          {messages.length > 0 ? (
            <button type="button" className="btn btn--text" onClick={clear}>
              Clear chat
            </button>
          ) : (
            <span />
          )}
          <button type="submit" className="btn btn--lamp" disabled={!draft.trim() || thinking}>
            Send
          </button>
        </div>
      </form>
    </aside>
  )
}
