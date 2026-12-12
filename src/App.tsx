import { useEffect, useState } from 'react'
import { Desk } from './components/Desk'
import { Login } from './components/Login'
import { Scene } from './scenes'
import { useSession } from './state/session'

/** How long loading may take before a "still loading" line appears. */
const SLOW_LOAD_MS = 700
/** While offline, check again this often on its own. */
const AUTO_RETRY_MS = 15_000

export default function App() {
  const { status, user, retry, recheck } = useSession()

  if (status !== 'ready') {
    return (
      <div className="app app--login" data-chrome="light" aria-busy={status === 'loading'}>
        <Scene id="rain" />
        {status === 'loading' && <LoadingNote />}
        {status === 'offline' && <Offline retry={retry} recheck={recheck} />}
      </div>
    )
  }

  return user ? <Desk key={user.id} /> : <Login />
}

/** Shown only when loading is slow (a server waking up), so fast loads don't flash it. */
function LoadingNote() {
  const [slow, setSlow] = useState(false)
  useEffect(() => {
    const timer = window.setTimeout(() => setSlow(true), SLOW_LOAD_MS)
    return () => window.clearTimeout(timer)
  }, [])
  if (!slow) return null
  return (
    <main className="offline">
      <p className="loading-note" role="status">
        <span className="loading-note__flame" aria-hidden="true" />
        Lighting the lamp…
      </p>
    </main>
  )
}

function Offline({ retry, recheck }: { retry: () => void; recheck: () => void }) {
  // Try again by itself when the connection comes back, and every so often.
  useEffect(() => {
    window.addEventListener('online', recheck)
    const timer = window.setInterval(recheck, AUTO_RETRY_MS)
    return () => {
      window.removeEventListener('online', recheck)
      window.clearInterval(timer)
    }
  }, [recheck])

  return (
    <main className="offline">
      <div className="offline__card paper" role="alert">
        <h1 className="offline__title">Can’t reach your desk</h1>
        {import.meta.env.DEV ? (
          <p>
            The API server isn’t answering. Start it with <code>npm run dev</code>.
          </p>
        ) : (
          <p>Check your internet connection. This page keeps trying on its own and opens your desk as soon as it can.</p>
        )}
        <button type="button" className="btn btn--lamp" onClick={retry}>
          Try again now
        </button>
      </div>
    </main>
  )
}
