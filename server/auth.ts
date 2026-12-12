import { createHash, randomBytes, randomUUID, scrypt, timingSafeEqual, type ScryptOptions } from 'node:crypto'
import type { IncomingMessage, ServerResponse } from 'node:http'
import type { User } from '../src/types.ts'
import { config } from './config.ts'
import * as db from './db.ts'
import { HttpError, parseCookies } from './http.ts'

const COOKIE = 'swm_session'
const MIN_PASSWORD = 8
const MAX_PASSWORD = 200
const MAX_NAME = 60
const SCRYPT = { N: 16384, r: 8, p: 1, keyLength: 64 }

function scryptAsync(password: string, salt: Buffer, keyLength: number, options: ScryptOptions): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scrypt(password, salt, keyLength, options, (err, key) => (err ? reject(err) : resolve(key)))
  })
}

async function hashPassword(password: string): Promise<string> {
  const { N, r, p, keyLength } = SCRYPT
  const salt = randomBytes(16)
  const key = await scryptAsync(password, salt, keyLength, { N, r, p })
  return ['scrypt', N, r, p, salt.toString('base64'), key.toString('base64')].join('$')
}

async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [scheme, N, r, p, salt, hash] = stored.split('$')
  if (scheme !== 'scrypt' || !salt || !hash) return false
  const expected = Buffer.from(hash, 'base64')
  const key = await scryptAsync(password, Buffer.from(salt, 'base64'), expected.length, {
    N: Number(N),
    r: Number(r),
    p: Number(p),
  })
  return timingSafeEqual(key, expected)
}

// Verified against when the email is unknown, so a wrong email takes as long as a wrong password.
const DUMMY_HASH = await hashPassword(randomBytes(16).toString('hex'))

function sha256(value: string): string {
  return createHash('sha256').update(value).digest('hex')
}

function toPublic({ id, name, email }: db.UserRow): User {
  return { id, name, email }
}

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase()
}

function cleanName(name: string): string {
  const trimmed = name.trim().replace(/\s+/g, ' ')
  if (!trimmed) throw new HttpError(400, 'Add your name so your buddy knows what to call you.')
  if (trimmed.length > MAX_NAME) throw new HttpError(400, `Keep your name under ${MAX_NAME} characters.`)
  return trimmed
}

export async function signUp(name: string, email: string, password: string): Promise<User> {
  const user = {
    id: randomUUID(),
    name: cleanName(name),
    email: normalizeEmail(email),
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(user.email)) throw new HttpError(400, 'Enter a valid email address.')
  checkNewPassword(password)
  if (await db.userByEmail(user.email)) {
    throw new HttpError(409, 'An account with this email already exists. Sign in instead.')
  }

  await db.insertUser(user.id, user.name, user.email, await hashPassword(password))
  return user
}

export async function signIn(email: string, password: string): Promise<User> {
  const row = await db.userByEmail(normalizeEmail(email))
  const ok = await verifyPassword(password.slice(0, MAX_PASSWORD), row?.password_hash ?? DUMMY_HASH)
  if (!row || !ok) throw new HttpError(401, "That email and password don't match an account.")
  return toPublic(row)
}

function checkNewPassword(password: string): void {
  if (password.length < MIN_PASSWORD) throw new HttpError(400, `Use at least ${MIN_PASSWORD} characters for your password.`)
  if (password.length > MAX_PASSWORD) throw new HttpError(400, `Keep your password under ${MAX_PASSWORD} characters.`)
}

/** Throws unless `password` is this user's current password. */
export async function confirmPassword(userId: string, password: string): Promise<void> {
  const row = await db.userById(userId)
  if (!row || !(await verifyPassword(password.slice(0, MAX_PASSWORD), row.password_hash))) {
    throw new HttpError(403, "That isn't your current password.")
  }
}

/** Sets a new password and signs out every other device. */
export async function changePassword(res: ServerResponse, userId: string, current: string, next: string): Promise<void> {
  await confirmPassword(userId, current)
  checkNewPassword(next)
  await db.updatePassword(userId, await hashPassword(next))
  await db.deleteUserSessions(userId)
  await startSession(res, userId)
}

export async function deleteAccount(res: ServerResponse, userId: string, password: string): Promise<void> {
  await confirmPassword(userId, password)
  await db.deleteUser(userId)
  res.setHeader('Set-Cookie', cookie('', 0))
}

export async function rename(userId: string, name: string): Promise<string> {
  const clean = cleanName(name)
  await db.renameUser(userId, clean)
  return clean
}

export async function startSession(res: ServerResponse, userId: string): Promise<void> {
  const token = randomBytes(32).toString('base64url')
  const maxAge = config.sessionDays * 24 * 60 * 60
  await db.insertSession(sha256(token), userId, Date.now() + maxAge * 1000)
  res.setHeader('Set-Cookie', cookie(token, maxAge))
}

export async function endSession(req: IncomingMessage, res: ServerResponse): Promise<void> {
  const token = parseCookies(req)[COOKIE]
  if (token) await db.deleteSession(sha256(token))
  res.setHeader('Set-Cookie', cookie('', 0))
}

export async function sessionUser(req: IncomingMessage): Promise<User | null> {
  const token = parseCookies(req)[COOKIE]
  if (!token) return null
  const row = await db.userBySession(sha256(token))
  return row ? toPublic(row) : null
}

export async function requireUser(req: IncomingMessage): Promise<User> {
  const user = await sessionUser(req)
  if (!user) throw new HttpError(401, 'Your session ended. Sign in again.')
  return user
}

function cookie(value: string, maxAge: number): string {
  const parts = [`${COOKIE}=${value}`, 'Path=/', 'HttpOnly', 'SameSite=Lax', `Max-Age=${maxAge}`]
  if (config.production) parts.push('Secure')
  return parts.join('; ')
}
