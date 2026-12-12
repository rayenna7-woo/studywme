import type { AiProvider, SpotifyStatus, User } from '../types'
import { api } from './api'

/** What the server sends whenever a session starts or is restored. */
export type SessionData = {
  user: User | null
  /** Everything this user has saved, keyed by kind: prefs, cards, feynman, chat, stats, pomodoroTask. */
  data: Record<string, unknown>
  /** Which AI providers have a key on the server. */
  ai: Record<AiProvider, boolean>
  spotify: SpotifyStatus
}

export function fetchSession(): Promise<SessionData> {
  return api<SessionData>('GET', '/session')
}

export function signUp(name: string, email: string, password: string): Promise<SessionData> {
  return api<SessionData>('POST', '/signup', { name, email, password })
}

export function signIn(email: string, password: string): Promise<SessionData> {
  return api<SessionData>('POST', '/signin', { email, password })
}

export async function signOut(): Promise<void> {
  await api('POST', '/signout', {})
}

export async function renameUser(name: string): Promise<User> {
  const { user } = await api<{ user: User }>('PATCH', '/me', { name })
  return user
}

export async function changePassword(current: string, next: string): Promise<void> {
  await api('POST', '/password', { current, next })
}

export async function deleteAccount(password: string): Promise<void> {
  await api('POST', '/account/delete', { password })
}

/** A plain link: the browser downloads the file with the session cookie attached. */
export const EXPORT_URL = '/api/export'
