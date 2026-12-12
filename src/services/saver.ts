import { ApiError, api } from './api'

// Saves user data to the server in batches: changes made within SAVE_DELAY_MS
// of each other go out as one request, and only the latest value of each kind is sent.

const SAVE_DELAY_MS = 800
const RETRY_DELAY_MS = 10_000

let pending: Record<string, unknown> = {}
let timer: number | undefined
let onError: (message: string, status?: number) => void = () => {}
let failing = false

/** The handler gets the error message when a save fails, and '' once saving works again. */
export function setSaveErrorHandler(handler: (message: string, status?: number) => void): void {
  onError = handler
}

export function queueSave(name: string, value: unknown): void {
  pending[name] = value
  window.clearTimeout(timer)
  timer = window.setTimeout(() => void flush(), SAVE_DELAY_MS)
}

export async function flush(keepalive = false): Promise<void> {
  window.clearTimeout(timer)
  if (Object.keys(pending).length === 0) return
  const batch = pending
  pending = {}
  // Browsers cap keepalive bodies at 64 KB; larger saves use a normal request and may not finish if the tab closes.
  const small = JSON.stringify(batch).length < 60_000
  try {
    await api('PUT', '/data', batch, { keepalive: keepalive && small })
    if (failing) onError('')
    failing = false
  } catch (err) {
    failing = true
    // Put the batch back under anything newer, so the next save retries it.
    pending = { ...batch, ...pending }
    onError(err instanceof Error ? err.message : 'Your latest changes were not saved.', err instanceof ApiError ? err.status : undefined)
    // Retry on their own only when the problem is likely temporary (offline, server error).
    if (err instanceof ApiError && (err.status === 0 || err.status >= 500)) {
      timer = window.setTimeout(() => void flush(), RETRY_DELAY_MS)
    }
  }
}

/** Drops unsent changes, e.g. after signing out. */
export function discardPending(): void {
  window.clearTimeout(timer)
  pending = {}
}

// Send what's left when the tab is hidden or closed.
window.addEventListener('pagehide', () => void flush(true))
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') void flush(true)
})
