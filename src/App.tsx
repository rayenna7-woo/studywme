import { Desk } from './components/Desk'
import { Login } from './components/Login'
import { Scene } from './scenes'
import { useSession } from './state/session'

export default function App() {
  const { status, user, retry } = useSession()

  if (status !== 'ready') {
    return (
      <div className="app app--login" data-chrome="light" aria-busy={status === 'loading'}>
        <Scene id="rain" />
        {status === 'offline' && (
          <main className="offline">
            <div className="offline__card paper" role="alert">
              <h1 className="offline__title">Can’t reach the server</h1>
              <p>Your desk is saved on the server, so it needs to be running. If you’re running this yourself, start it with <code>npm run dev</code>.</p>
              <button type="button" className="btn btn--lamp" onClick={retry}>
                Try again
              </button>
            </div>
          </main>
        )}
      </div>
    )
  }

  return user ? <Desk key={user.id} /> : <Login />
}
