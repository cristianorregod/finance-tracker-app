import createClient, { type Middleware } from 'openapi-fetch'
import { API_URL } from './config'
import type { paths } from './schema'
import { getAccessToken, refreshSession } from './session'

/** Endpoints that authenticate by themselves and must never trigger a refresh. */
const PUBLIC_PATHS = new Set(['/v1/auth/login', '/v1/auth/refresh', '/v1/auth/logout'])

/** Untouched copies of outgoing requests, kept until their response so a 401 can be retried. */
const pendingRetries = new Map<string, Request>()

/**
 * Adds the bearer token and, when the API answers 401, refreshes the session once
 * (single-flight across concurrent requests) and replays the request with the new token.
 * When the refresh is rejected the session ends and the app sends the user to /login.
 */
export const authMiddleware: Middleware = {
  onRequest({ request, schemaPath, id }) {
    if (PUBLIC_PATHS.has(schemaPath)) return undefined
    const token = getAccessToken()
    if (token) request.headers.set('Authorization', `Bearer ${token}`)
    pendingRetries.set(id, request.clone())
    return request
  },

  async onResponse({ request, response, schemaPath, id, options }) {
    const retry = pendingRetries.get(id)
    pendingRetries.delete(id)
    if (response.status !== 401 || PUBLIC_PATHS.has(schemaPath) || !retry) return undefined

    const sent = request.headers.get('Authorization')
    const current = getAccessToken()
    // Another request may already have refreshed while this one was in flight.
    const alreadyRefreshed = current !== null && sent !== `Bearer ${current}`
    if (!alreadyRefreshed && (await refreshSession()) !== 'refreshed') return undefined

    retry.headers.set('Authorization', `Bearer ${getAccessToken() ?? ''}`)
    return options.fetch(retry)
  },

  onError({ id }) {
    pendingRetries.delete(id)
  },
}

export const api = createClient<paths>({
  baseUrl: API_URL,
  // Resolve fetch on every call so test interceptors (and polyfills) installed later apply.
  fetch: (request) => globalThis.fetch(request),
})
api.use(authMiddleware)
