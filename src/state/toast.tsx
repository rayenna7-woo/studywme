import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from 'react'

type Toast = { id: number; text: string; action?: { label: string; run: () => void } }
type ToastFn = (text: string, action?: Toast['action']) => void

const ToastContext = createContext<ToastFn | null>(null)
const SHOW_MS = 4200

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([])
  const nextId = useRef(1)

  const dismiss = useCallback((id: number) => setToasts((all) => all.filter((t) => t.id !== id)), [])

  const toast = useCallback<ToastFn>(
    (text, action) => {
      const id = nextId.current++
      setToasts((all) => [...all.slice(-2), { id, text, action }])
      window.setTimeout(() => dismiss(id), action ? SHOW_MS * 1.6 : SHOW_MS)
    },
    [dismiss],
  )

  const value = useMemo(() => toast, [toast])

  return (
    <ToastContext.Provider value={value}>
      {children}
      <ol className="toasts" aria-live="polite">
        {toasts.map((t) => (
          <li key={t.id} className="toast">
            <span>{t.text}</span>
            {t.action && (
              <button
                type="button"
                className="toast__action"
                onClick={() => {
                  t.action?.run()
                  dismiss(t.id)
                }}
              >
                {t.action.label}
              </button>
            )}
          </li>
        ))}
      </ol>
    </ToastContext.Provider>
  )
}

export function useToast(): ToastFn {
  const value = useContext(ToastContext)
  if (!value) throw new Error('useToast must be used inside ToastProvider')
  return value
}
