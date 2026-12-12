import type { IncomingMessage, ServerResponse } from 'node:http'
import { config } from './config.ts'
import { hitRateLimit } from './db.ts'

/** An error whose message is safe and useful to show the person using the app. */
export class HttpError extends Error {
  readonly status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

const MAX_BODY_BYTES = 512 * 1024

export async function readJson(req: IncomingMessage): Promise<unknown> {
  // Requiring JSON also blocks cross-site form posts (they can't set this header without CORS).
  if (!req.headers['content-type']?.startsWith('application/json')) {
    throw new HttpError(415, 'Send the request as JSON.')
  }
  const chunks: Buffer[] = []
  let size = 0
  for await (const chunk of req as AsyncIterable<Buffer>) {
    size += chunk.length
    if (size > MAX_BODY_BYTES) throw new HttpError(413, 'That is too much data to save at once.')
    chunks.push(chunk)
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'))
  } catch {
    throw new HttpError(400, 'The request body is not valid JSON.')
  }
}

export function sendJson(res: ServerResponse, status: number, body: unknown): void {
  const payload = JSON.stringify(body)
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(payload),
    'Cache-Control': 'no-store',
  })
  res.end(payload)
}

export function parseCookies(req: IncomingMessage): Record<string, string> {
  const header = req.headers.cookie
  if (!header) return {}
  const cookies: Record<string, string> = {}
  for (const part of header.split(';')) {
    const eq = part.indexOf('=')
    if (eq === -1) continue
    cookies[part.slice(0, eq).trim()] = decodeURIComponent(part.slice(eq + 1).trim())
  }
  return cookies
}

export function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export function clientIp(req: IncomingMessage): string {
  // On Vercel every request arrives through its proxy, which puts the visitor's address here.
  if (config.vercel) {
    const forwarded = req.headers['x-forwarded-for']
    const first = (Array.isArray(forwarded) ? forwarded[0] : forwarded)?.split(',')[0]?.trim()
    if (first) return first
  }
  return req.socket.remoteAddress ?? 'unknown'
}

/**
 * Fixed-window rate limiter. The counts live in the database so they hold
 * across processes (each Vercel request may run in a fresh one).
 */
export function rateLimiter(name: string, limit: number, windowMs: number) {
  return async (key: string): Promise<boolean> => (await hitRateLimit(`${name}|${key}`, windowMs)) <= limit
}
