import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource/young-serif/400.css'
import '@fontsource/atkinson-hyperlegible/400.css'
import '@fontsource/atkinson-hyperlegible/700.css'
import './styles/base.css'
import './styles/scene.css'
import './styles/desk.css'
import './styles/techniques.css'
import './styles/login.css'
import './styles/addons.css'
import './styles/cozy.css'
import './styles/spotify.css'
import App from './App.tsx'
import { SessionProvider } from './state/session'
import { ToastProvider } from './state/toast'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <SessionProvider>
      <ToastProvider>
        <App />
      </ToastProvider>
    </SessionProvider>
  </StrictMode>,
)
