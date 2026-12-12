import type { IncomingMessage, ServerResponse } from 'node:http'
import type { AiProvider, User } from '../src/types.ts'
import * as ai from './ai.ts'
import * as auth from './auth.ts'
import { config } from './config.ts'
import * as db from './db.ts'
import * as spotify from './spotify.ts'
import { HttpError, clientIp, isObject, rateLimiter, readJson, sendJson } from './http.ts'

// ---------------------------------------------------------------------------
// What a user can store, and what shape each kind of data must have.

const DATA_KINDS = {
  prefs: 'object',
  stats: 'object',
  log: 'object',
  tasks: 'array',
  cards: 'array',
  feynman: 'array',
  chat: 'array',
  pomodoroTask: 'string',
  playlists: 'array',
} as const
type DataKind = keyof typeof DATA_KINDS
const MAX_ITEM_BYTES = 256 * 1024

function isDataKind(name: string): name is DataKind {
  return Object.hasOwn(DATA_KINDS, name)
}

function matchesKind(kind: DataKind, value: unknown): boolean {
  const expected = DATA_KINDS[kind]
  if (expected === 'array') return Array.isArray(value)
  if (expected === 'object') return isObject(value)
  return typeof value === expected
}

// ---------------------------------------------------------------------------
// Limits: generous for a person, tight for a script.

const signInLimit = rateLimiter('signin', 10, 15 * 60_000)
// A whole class on one school network shares an IP, so this allows a classroom's worth.
const signUpLimit = rateLimiter('signup', 30, 60 * 60_000)
const chatLimit = rateLimiter('chat', 20, 60_000)
// Re-entering your password (to change it or delete the account) gets its own budget.
const passwordLimit = rateLimiter('password', 10, 15 * 60_000)
const spotifyLimit = rateLimiter('spotify', 30, 60_000)

async function checkSpotifyLimit(userId: string): Promise<void> {
  if (!(await spotifyLimit(userId))) throw new HttpError(429, 'Too many Spotify requests. Wait a minute and try again.')
}

async function checkPasswordLimit(userId: string): Promise<void> {
  if (!(await passwordLimit(userId))) throw new HttpError(429, 'Too many password attempts. Wait 15 minutes and try again.')
}

const MAX_CHAT_TURNS = 20
const MAX_TURN_CHARS = 4000
const MAX_NOTES_CHARS = 12_000
const TECHNIQUES: Record<string, string> = { pomodoro: 'Pomodoro timer', flashcards: 'flashcards', feynman: 'Feynman notebook', logbook: 'logbook' }

function providerFrom(value: unknown): AiProvider {
  return value === 'gemini' ? 'gemini' : 'groq'
}

// ---------------------------------------------------------------------------

function str(body: Record<string, unknown>, key: string): string {
  const value = body[key]
  return typeof value === 'string' ? value : ''
}

async function body(req: IncomingMessage): Promise<Record<string, unknown>> {
  const parsed = await readJson(req)
  if (!isObject(parsed)) throw new HttpError(400, 'The request body must be a JSON object.')
  return parsed
}

async function sessionPayload(user: User | null) {
  // Both lookups go to the database; on Turso each is a network round trip, so run them together.
  const [data, spotifyStatus] = user
    ? await Promise.all([db.allUserData(user.id), spotify.status(user.id)])
    : [{}, { configured: spotify.isConfigured(), connected: false, name: '' }]
  return {
    user,
    data,
    ai: { groq: ai.isConfigured('groq'), gemini: ai.isConfigured('gemini') },
    spotify: spotifyStatus,
  }
}

type Handler = (req: IncomingMessage, res: ServerResponse) => Promise<void>

const routes: Record<string, Handler> = {
  'GET /api/health': async (_req, res) => sendJson(res, 200, { ok: true }),

  'GET /api/session': async (req, res) => sendJson(res, 200, await sessionPayload(await auth.sessionUser(req))),

  'POST /api/signup': async (req, res) => {
    if (!(await signUpLimit(clientIp(req)))) throw new HttpError(429, 'Too many new accounts from here. Try again in an hour.')
    const b = await body(req)
    const user = await auth.signUp(str(b, 'name'), str(b, 'email'), str(b, 'password'))
    await auth.startSession(res, user.id)
    sendJson(res, 201, await sessionPayload(user))
  },

  'POST /api/signin': async (req, res) => {
    const b = await body(req)
    const email = str(b, 'email').trim().toLowerCase()
    if (!(await signInLimit(`${clientIp(req)}|${email}`))) {
      throw new HttpError(429, 'Too many sign-in attempts. Wait 15 minutes and try again.')
    }
    const user = await auth.signIn(email, str(b, 'password'))
    await auth.startSession(res, user.id)
    sendJson(res, 200, await sessionPayload(user))
  },

  'POST /api/signout': async (req, res) => {
    await auth.endSession(req, res)
    sendJson(res, 200, { ok: true })
  },

  'POST /api/password': async (req, res) => {
    const user = await auth.requireUser(req)
    await checkPasswordLimit(user.id)
    const b = await body(req)
    await auth.changePassword(res, user.id, str(b, 'current'), str(b, 'next'))
    sendJson(res, 200, { ok: true })
  },

  'POST /api/account/delete': async (req, res) => {
    const user = await auth.requireUser(req)
    await checkPasswordLimit(user.id)
    await auth.deleteAccount(res, user.id, str(await body(req), 'password'))
    sendJson(res, 200, { ok: true })
  },

  'GET /api/export': async (req, res) => {
    const user = await auth.requireUser(req)
    const payload = JSON.stringify({ app: 'study with me', exportedAt: new Date().toISOString(), user, data: await db.allUserData(user.id) }, null, 2)
    res.writeHead(200, {
      'Content-Type': 'application/json; charset=utf-8',
      'Content-Disposition': 'attachment; filename="study-with-me-export.json"',
      'Cache-Control': 'no-store',
    })
    res.end(payload)
  },

  'PATCH /api/me': async (req, res) => {
    const user = await auth.requireUser(req)
    const name = await auth.rename(user.id, str(await body(req), 'name'))
    sendJson(res, 200, { user: { ...user, name } })
  },

  'PUT /api/data': async (req, res) => {
    const user = await auth.requireUser(req)
    const entries: [string, string][] = []
    for (const [name, value] of Object.entries(await body(req))) {
      if (!isDataKind(name)) throw new HttpError(400, `"${name}" isn't something the app saves.`)
      if (!matchesKind(name, value)) throw new HttpError(400, `"${name}" must be a${DATA_KINDS[name] === 'array' ? 'n' : ''} ${DATA_KINDS[name]}.`)
      const json = JSON.stringify(value)
      if (Buffer.byteLength(json) > MAX_ITEM_BYTES) {
        throw new HttpError(413, name === 'chat' ? 'Your chat history is full. Clear it to keep chatting.' : `Your ${name} got too big to save.`)
      }
      entries.push([name, json])
    }
    await db.saveUserData(user.id, entries)
    sendJson(res, 200, { ok: true })
  },

  'POST /api/chat': async (req, res) => {
    const user = await auth.requireUser(req)
    if (!(await chatLimit(user.id))) throw new HttpError(429, "You're sending messages quickly. Wait a minute and try again.")
    const b = await body(req)
    const provider = providerFrom(b.provider)
    if (!Array.isArray(b.messages)) throw new HttpError(400, 'Send the conversation as a list of messages.')

    const turns: ai.Turn[] = b.messages
      .filter((m): m is Record<string, unknown> => isObject(m) && typeof m.text === 'string' && m.text.trim() !== '')
      .slice(-MAX_CHAT_TURNS)
      .map((m) => ({ role: m.role === 'buddy' ? 'buddy' : 'user', text: String(m.text).slice(0, MAX_TURN_CHARS) }))
    if (turns.at(-1)?.role !== 'user') throw new HttpError(400, 'The last message should be yours.')

    const key = str(b, 'technique')
    const technique = Object.hasOwn(TECHNIQUES, key) ? TECHNIQUES[key] : ''
    sendJson(res, 200, { reply: await ai.reply(provider, user.name, technique, turns) })
  },

  'POST /api/spotify/connect': async (req, res) => {
    const user = await auth.requireUser(req)
    await checkSpotifyLimit(user.id)
    sendJson(res, 200, { url: await spotify.startLink(user.id) })
  },

  // Spotify sends the browser here after the person allows (or declines) access.
  'GET /api/spotify/callback': async (req, res) => {
    const outcome = await spotify.finishLink(new URL(req.url ?? '/', 'http://local').searchParams)
    res.writeHead(302, { Location: `${config.appUrl}/?spotify=${outcome}`, 'Cache-Control': 'no-store' })
    res.end()
  },

  'GET /api/spotify/playlists': async (req, res) => {
    const user = await auth.requireUser(req)
    await checkSpotifyLimit(user.id)
    sendJson(res, 200, { playlists: await spotify.playlists(user.id) })
  },

  'POST /api/spotify/disconnect': async (req, res) => {
    const user = await auth.requireUser(req)
    await spotify.unlink(user.id)
    sendJson(res, 200, { ok: true })
  },

  'POST /api/cards/generate': async (req, res) => {
    const user = await auth.requireUser(req)
    if (!(await chatLimit(user.id))) throw new HttpError(429, "You're asking quickly. Wait a minute and try again.")
    const b = await body(req)
    const notes = str(b, 'notes').trim()
    if (notes.length < 40) throw new HttpError(400, 'Paste a bit more: a paragraph or a few lines of notes.')
    if (notes.length > MAX_NOTES_CHARS) throw new HttpError(413, `Paste up to ${MAX_NOTES_CHARS.toLocaleString('en')} characters at a time.`)
    sendJson(res, 200, { cards: await ai.generateCards(providerFrom(b.provider), notes) })
  },
}

// ---------------------------------------------------------------------------

/** Blocks cross-site writes: a browser always sends Origin on a cross-site POST/PUT/PATCH. */
function checkOrigin(req: IncomingMessage): void {
  const origin = req.headers.origin
  if (!origin || req.method === 'GET' || req.method === 'HEAD') return
  let host: string
  try {
    host = new URL(origin).host
  } catch {
    throw new HttpError(403, 'Request blocked.')
  }
  if (host !== req.headers.host) throw new HttpError(403, 'Request blocked.')
}

/** Roughly one request in fifty also sweeps out expired rows, so no timer is needed. */
const CLEANUP_CHANCE = 0.02

/** Answers one /api request. Used by the local server and by the Vercel function. */
export async function handleApi(req: IncomingMessage, res: ServerResponse, path: string): Promise<void> {
  try {
    checkOrigin(req)
    if (Math.random() < CLEANUP_CHANCE) await db.deleteExpired()
    const route = routes[`${req.method} ${path}`]
    if (!route) throw new HttpError(404, 'There is nothing at this address.')
    await route(req, res)
  } catch (err) {
    if (err instanceof HttpError) return sendJson(res, err.status, { error: err.message })
    console.error(`[api] ${req.method} ${path}`, err)
    sendJson(res, 500, { error: 'Something went wrong on the server. Try again.' })
  }
}
