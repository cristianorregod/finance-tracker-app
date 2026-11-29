/**
 * The auth session: a short-lived access token kept only in memory and the refresh token
 * kept in localStorage, so a reload can resume the session without storing the access token.
 *
 * Refresh tokens are single-use (the API revokes the whole family when one is reused), so
 * refreshes are single-flight within a tab and serialized across tabs with the Web Locks API.
 */
import { API_URL } from './config'
import type { TokenPair } from './types'

export type SessionStatus = 'loading' | 'authenticated' | 'anonymous' | 'unreachable'

export const REFRESH_TOKEN_KEY = 'ft.refreshToken'
const LOCK_NAME = 'ft.auth.refresh'

let accessToken: string | null = null
let status: SessionStatus = 'anonymous'
let inflight: Promise<RefreshOutcome> | null = null
const listeners = new Set<() => void>()

export type RefreshOutcome = 'refreshed' | 'rejected' | 'unreachable'

function readRefreshToken(): string | null {
  try {
    return localStorage.getItem(REFRESH_TOKEN_KEY)
  } catch {
    return null
  }
}

function writeRefreshToken(token: string | null): void {
  try {
    if (token) localStorage.setItem(REFRESH_TOKEN_KEY, token)
    else localStorage.removeItem(REFRESH_TOKEN_KEY)
  } catch {
    // Storage can be unavailable (private mode); the session then lasts until reload.
  }
}

function setStatus(next: SessionStatus): void {
  if (status === next) return
  status = next
  listeners.forEach((listener) => listener())
}

export function getAccessToken(): string | null {
  return accessToken
}

export function getRefreshToken(): string | null {
  return readRefreshToken()
}

export function getSessionStatus(): SessionStatus {
  return status
}

export function subscribeSession(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function startSession(tokens: TokenPair): void {
  accessToken = tokens.access_token
  writeRefreshToken(tokens.refresh_token)
  setStatus('authenticated')
}

export function endSession(): void {
  accessToken = null
  writeRefreshToken(null)
  setStatus('anonymous')
}

async function requestRefresh(): Promise<RefreshOutcome> {
  // Read inside the lock: another tab may have just rotated the token.
  const refreshToken = readRefreshToken()
  if (!refreshToken) {
    endSession()
    return 'rejected'
  }
  let response: Response
  try {
    response = await fetch(`${API_URL}/v1/auth/refresh`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refresh_token: refreshToken }),
    })
  } catch {
    return 'unreachable'
  }
  if (response.status >= 500) return 'unreachable'
  if (!response.ok) {
    endSession()
    return 'rejected'
  }
  startSession((await response.json()) as TokenPair)
  return 'refreshed'
}

async function refreshWithLock(): Promise<RefreshOutcome> {
  if (typeof navigator !== 'undefined' && 'locks' in navigator) {
    return await navigator.locks.request(LOCK_NAME, requestRefresh)
  }
  return requestRefresh()
}

/** Exchange the refresh token for a new pair. Concurrent callers share one request. */
export function refreshSession(): Promise<RefreshOutcome> {
  if (inflight) return inflight
  const current = refreshWithLock().finally(() => {
    inflight = null
  })
  inflight = current
  return current
}

/** Resume a stored session on start-up. Safe to call more than once. */
export async function bootstrapSession(): Promise<void> {
  if (status === 'authenticated' || !readRefreshToken()) {
    if (status !== 'authenticated') setStatus('anonymous')
    return
  }
  setStatus('loading')
  const outcome = await refreshSession()
  if (outcome === 'unreachable') setStatus('unreachable')
}

/** Initial status before bootstrap runs: avoids flashing the login screen on reload. */
export function initSessionStatus(): void {
  if (status !== 'authenticated') setStatus(readRefreshToken() ? 'loading' : 'anonymous')
}

/** Test helper: forget the in-memory session without touching listeners. */
export function resetSession(): void {
  accessToken = null
  inflight = null
  status = 'anonymous'
}
