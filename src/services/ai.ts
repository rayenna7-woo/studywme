import type { AiProvider, CardDraft, ChatMessage, Technique } from '../types'
import { api } from './api'

// Our server forwards these to Groq or Gemini with its own key. API keys never ship in frontend code.

const MAX_TURNS = 20

export async function askBuddy(history: ChatMessage[], provider: AiProvider, technique: Technique): Promise<string> {
  const messages = history.slice(-MAX_TURNS).map(({ role, text }) => ({ role, text }))
  const { reply } = await api<{ reply: string }>('POST', '/chat', { provider, technique, messages })
  return reply
}

export async function generateCards(notes: string, provider: AiProvider): Promise<CardDraft[]> {
  const { cards } = await api<{ cards: CardDraft[] }>('POST', '/cards/generate', { provider, notes })
  return cards
}
