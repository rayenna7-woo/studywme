import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from 'react'
import { askBuddy } from '../services/ai'
import { newId } from '../services/id'
import type { ChatMessage } from '../types'
import { useSession, useUserState } from './session'

/** Older messages are dropped so the saved chat stays well under the server's size limit. */
const KEEP_MESSAGES = 100

type BuddyValue = {
  open: boolean
  setOpen: (open: boolean) => void
  messages: ChatMessage[]
  thinking: boolean
  send: (text: string) => Promise<void>
  /** Drops the last failed reply and asks again. */
  retry: () => Promise<void>
  clear: () => void
}

const BuddyContext = createContext<BuddyValue | null>(null)

export function BuddyProvider({ children }: { children: ReactNode }) {
  const { prefs, updatePrefs } = useSession()
  const [messages, setMessages] = useUserState<ChatMessage[]>('chat', [])
  const [thinking, setThinking] = useState(false)
  const busy = useRef(false)

  const setOpen = useCallback((open: boolean) => updatePrefs({ buddyOpen: open }), [updatePrefs])

  const ask = useCallback(
    async (history: ChatMessage[]) => {
      busy.current = true
      setMessages(history.slice(-KEEP_MESSAGES))
      setOpen(true)
      setThinking(true)
      try {
        const reply = await askBuddy(history.filter((m) => !m.error), prefs.aiProvider, prefs.technique)
        setMessages((current) => [...current, { id: newId(), role: 'buddy' as const, text: reply, at: Date.now() }].slice(-KEEP_MESSAGES))
      } catch (err) {
        const text = err instanceof Error ? err.message : "I couldn't reach the server. Check your connection and send it again."
        setMessages((current) => [...current, { id: newId(), role: 'buddy' as const, text, at: Date.now(), error: true }].slice(-KEEP_MESSAGES))
      } finally {
        busy.current = false
        setThinking(false)
      }
    },
    [setMessages, setOpen, prefs.aiProvider, prefs.technique],
  )

  const send = useCallback(
    async (text: string) => {
      const trimmed = text.trim()
      if (!trimmed || busy.current) return
      await ask([...messages, { id: newId(), role: 'user', text: trimmed, at: Date.now() }])
    },
    [ask, messages],
  )

  const retry = useCallback(async () => {
    if (busy.current) return
    let end = messages.length
    while (end > 0 && messages[end - 1].error) end--
    if (end === 0 || messages[end - 1].role !== 'user') return
    await ask(messages.slice(0, end))
  }, [ask, messages])

  const value = useMemo<BuddyValue>(
    () => ({ open: prefs.buddyOpen, setOpen, messages, thinking, send, retry, clear: () => setMessages([]) }),
    [prefs.buddyOpen, setOpen, messages, thinking, send, retry, setMessages],
  )

  return <BuddyContext.Provider value={value}>{children}</BuddyContext.Provider>
}

export function useBuddy(): BuddyValue {
  const value = useContext(BuddyContext)
  if (!value) throw new Error('useBuddy must be used inside BuddyProvider')
  return value
}
