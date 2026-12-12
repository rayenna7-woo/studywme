import type { AiProvider } from '../src/types.ts'
import { config } from './config.ts'
import { HttpError } from './http.ts'

export type Turn = { role: 'user' | 'buddy'; text: string }
export type CardDraft = { front: string; back: string }

const TIMEOUT_MS = 30_000
const MAX_CARDS = 30
const MAX_SIDE_CHARS = 400

function buddyPrompt(name: string, technique: string): string {
  return [
    `You are the study buddy inside "study with me", a cozy study app. You're talking with ${name}.`,
    'The app has a Pomodoro timer, Leitner flashcards and a Feynman-technique notebook.',
    technique ? `Right now they have the ${technique} open.` : '',
    'Help them learn: explain things simply with a concrete example, quiz them one question at a time',
    'and wait for their answer, check their explanations and point out gaps kindly but honestly.',
    'When asked for flashcards, write each one on two lines as "Q: ..." then "A: ...", so the app can add them.',
    'Be warm and brief: a few short paragraphs at most. Use plain text; "- " bullets and **bold** are fine, nothing else.',
    "If you don't know something, say so instead of guessing.",
  ]
    .filter(Boolean)
    .join(' ')
}

const CARDS_PROMPT = [
  'You turn study notes into flashcards for spaced repetition.',
  `Write up to ${MAX_CARDS} cards covering the most important facts and ideas, one idea per card.`,
  'Fronts are specific questions; backs are short, complete answers (one or two sentences).',
  'Use only what the notes say. Write in the same language as the notes.',
  'Reply with JSON only, shaped exactly like {"cards":[{"front":"...","back":"..."}]}.',
].join(' ')

export function isConfigured(provider: AiProvider): boolean {
  return Boolean(config[provider].key)
}

function providerName(provider: AiProvider): string {
  return provider === 'groq' ? 'Groq' : 'Gemini'
}

function requireKey(provider: AiProvider): void {
  if (isConfigured(provider)) return
  const envName = provider === 'groq' ? 'GROQ_API_KEY' : 'GEMINI_API_KEY'
  const other = provider === 'groq' ? 'gemini' : 'groq'
  const hint = isConfigured(other) ? ` Switch to ${providerName(other)} in settings, or add` : ' Add'
  throw new HttpError(503, `${providerName(provider)} isn't set up on the server yet.${hint} ${envName} to the server's .env file.`)
}

export async function reply(provider: AiProvider, name: string, technique: string, turns: Turn[]): Promise<string> {
  requireKey(provider)
  const text = await complete(provider, buddyPrompt(name, technique), turns, { maxTokens: 800, json: false })
  if (!text.trim()) throw new HttpError(502, `${providerName(provider)} sent back an empty answer. Try asking again.`)
  return text.trim()
}

export async function generateCards(provider: AiProvider, notes: string): Promise<CardDraft[]> {
  requireKey(provider)
  const text = await complete(provider, CARDS_PROMPT, [{ role: 'user', text: notes }], { maxTokens: 2500, json: true })
  const cards = parseCards(text)
  if (cards.length === 0) throw new HttpError(502, "Couldn't make cards from that. Try notes with a few clear facts in them.")
  return cards
}

export function parseCards(text: string): CardDraft[] {
  // Models sometimes wrap JSON in prose or code fences; take the outermost object.
  const start = text.indexOf('{')
  const end = text.lastIndexOf('}')
  if (start === -1 || end <= start) return []
  let parsed: unknown
  try {
    parsed = JSON.parse(text.slice(start, end + 1))
  } catch {
    return []
  }
  const list = (parsed as { cards?: unknown }).cards
  if (!Array.isArray(list)) return []
  return list
    .filter((c): c is CardDraft => typeof c?.front === 'string' && typeof c?.back === 'string')
    .map((c) => ({ front: c.front.trim().slice(0, MAX_SIDE_CHARS), back: c.back.trim().slice(0, MAX_SIDE_CHARS) }))
    .filter((c) => c.front && c.back)
    .slice(0, MAX_CARDS)
}

// ---------------------------------------------------------------------------

type Options = { maxTokens: number; json: boolean }
/** Extra tokens for a reasoning model's thinking, on top of the answer's budget. */
const REASONING_ROOM = 1500

function complete(provider: AiProvider, system: string, turns: Turn[], options: Options): Promise<string> {
  return provider === 'groq' ? askGroq(system, turns, options) : askGemini(system, turns, options)
}

async function askGroq(system: string, turns: Turn[], { maxTokens, json }: Options): Promise<string> {
  // gpt-oss models think before answering, and the thinking counts against
  // max_tokens: keep it short and leave it room so the answer isn't cut off.
  const reasoning = config.groq.model.startsWith('openai/gpt-oss')
  const res = await call('groq', 'https://api.groq.com/openai/v1/chat/completions', {
    headers: { Authorization: `Bearer ${config.groq.key}` },
    body: {
      model: config.groq.model,
      max_tokens: reasoning ? maxTokens + REASONING_ROOM : maxTokens,
      ...(reasoning ? { reasoning_effort: 'low' } : {}),
      temperature: json ? 0.3 : 0.6,
      ...(json ? { response_format: { type: 'json_object' } } : {}),
      messages: [
        { role: 'system', content: system },
        ...turns.map((t) => ({ role: t.role === 'buddy' ? 'assistant' : 'user', content: t.text })),
      ],
    },
  })
  const data = res as { choices?: { message?: { content?: string } }[] }
  return data.choices?.[0]?.message?.content ?? ''
}

async function askGemini(system: string, turns: Turn[], { maxTokens, json }: Options): Promise<string> {
  // Gemini expects the conversation to open with a user turn.
  const firstUser = turns.findIndex((t) => t.role === 'user')
  const contents = turns.slice(Math.max(firstUser, 0)).map((t) => ({
    role: t.role === 'buddy' ? 'model' : 'user',
    parts: [{ text: t.text }],
  }))
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(config.gemini.model)}:generateContent`
  const res = await call('gemini', url, {
    headers: { 'x-goog-api-key': config.gemini.key },
    body: {
      systemInstruction: { parts: [{ text: system }] },
      contents,
      generationConfig: {
        maxOutputTokens: maxTokens,
        temperature: json ? 0.3 : 0.6,
        ...(json ? { responseMimeType: 'application/json' } : {}),
      },
    },
  })
  const data = res as { candidates?: { content?: { parts?: { text?: string }[] } }[] }
  return data.candidates?.[0]?.content?.parts?.map((p) => p.text ?? '').join('') ?? ''
}

async function call(
  provider: AiProvider,
  url: string,
  { headers, body }: { headers: Record<string, string>; body: unknown },
): Promise<unknown> {
  let res: Response
  try {
    res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...headers },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    })
  } catch (err) {
    const timedOut = err instanceof Error && err.name === 'TimeoutError'
    throw new HttpError(504, timedOut
      ? `${providerName(provider)} took too long to answer. Try again.`
      : `The server couldn't reach ${providerName(provider)}. Try again in a moment.`)
  }

  if (res.ok) return res.json()

  // Log the provider's own error for whoever runs the server; show the person a plain one.
  const detail = await res.text()
  console.error(`[ai] ${provider} ${res.status}: ${detail.slice(0, 500)}`)
  // Gemini reports a bad key as 400 API_KEY_INVALID rather than 401.
  if (res.status === 401 || res.status === 403 || detail.includes('API_KEY_INVALID')) {
    throw new HttpError(502, `The server's ${providerName(provider)} key was rejected. Check it in .env.`)
  }
  if (res.status === 429) {
    throw new HttpError(429, `${providerName(provider)}'s free tier limit was reached. Wait a minute and try again.`)
  }
  throw new HttpError(502, `${providerName(provider)} returned an error (${res.status}). Try again.`)
}
