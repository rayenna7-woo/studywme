import { useState, type FormEvent } from 'react'
import { Scene } from '../scenes'
import { useSession } from '../state/session'

type Mode = 'signin' | 'signup'

const DESK_ITEMS = [
  ['Pomodoro timer', 'Focused rounds with breaks built in, a to-do list, and a full-screen focus mode.'],
  ['Flashcards that space themselves', 'Cards you know come back less often. Paste a list or turn your notes into cards.'],
  ['Feynman notebook', 'Explain a topic simply to find what you don’t understand yet.'],
  ['A study buddy', 'Ask questions, get quizzed, check your explanations.'],
  ['A logbook', 'Daily goal, streaks and a calendar of the days you studied.'],
]

export function Login() {
  const { signIn, signUp } = useSession()
  const [mode, setMode] = useState<Mode>('signin')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setError('')
    setBusy(true)
    try {
      if (mode === 'signin') await signIn(email, password)
      else await signUp(name, email, password)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong. Try again.')
      setBusy(false)
    }
  }

  const switchMode = () => {
    setMode((m) => (m === 'signin' ? 'signup' : 'signin'))
    setError('')
  }

  return (
    <div className="app app--login" data-chrome="light">
      <Scene id="rain" />
      <main className="login">
        <section className="login__intro">
          <p className="wordmark">study with me</p>
          <h1 className="login__headline">A quiet desk for long study sessions.</h1>
          <ul className="login__list">
            {DESK_ITEMS.map(([title, text]) => (
              <li key={title}>
                <strong>{title}.</strong> {text}
              </li>
            ))}
          </ul>
        </section>

        <form className="library-card paper" onSubmit={submit} noValidate>
          <div className="library-card__head">
            <h2 className="library-card__title">{mode === 'signin' ? 'Welcome back' : 'Get your desk'}</h2>
            <p className="library-card__sub">
              {mode === 'signin' ? 'Sign in to pick up where you left off.' : 'Your wallpaper, timers, cards and notes are saved to your account.'}
            </p>
          </div>

          <div className="library-card__rows">
            {mode === 'signup' && (
              <label className="card-field">
                <span className="card-field__label">Name</span>
                <input className="card-field__input" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" required />
              </label>
            )}
            <label className="card-field">
              <span className="card-field__label">Email</span>
              <input className="card-field__input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required />
            </label>
            <label className="card-field">
              <span className="card-field__label">Password</span>
              <input
                className="card-field__input"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
                aria-describedby={mode === 'signup' ? 'pw-hint' : undefined}
                required
              />
            </label>
            {mode === 'signup' && (
              <p id="pw-hint" className="card-field__hint">
                At least 8 characters.
              </p>
            )}
          </div>

          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}

          <button type="submit" className="btn btn--lamp btn--wide btn--big" disabled={busy}>
            {busy ? (mode === 'signin' ? 'Signing in…' : 'Creating account…') : mode === 'signin' ? 'Sign in' : 'Create account'}
          </button>

          <p className="library-card__switch">
            {mode === 'signin' ? 'New here?' : 'Already have an account?'}{' '}
            <button type="button" className="link" onClick={switchMode}>
              {mode === 'signin' ? 'Create an account' : 'Sign in'}
            </button>
          </p>
        </form>
      </main>
    </div>
  )
}
