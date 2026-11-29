import { http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'
import { apiUrl } from '@/test/api'
import { sampleUser, tokenPair } from '@/test/fixtures'
import { server } from '@/test/server'
import { api } from './client'
import { ApiError, unwrap } from './errors'
import { getAccessToken, getSessionStatus, REFRESH_TOKEN_KEY, startSession } from './session'

/** /v1/me that only accepts the given access token. */
function meAcceptingOnly(token: string, seen: string[] = []) {
  return http.get(apiUrl('/v1/me'), ({ request }) => {
    const header = request.headers.get('Authorization') ?? ''
    seen.push(header)
    return header === `Bearer ${token}`
      ? HttpResponse.json(sampleUser)
      : HttpResponse.json({ error: { code: 'authentication_failed', message: 'Invalid token' } }, { status: 401 })
  })
}

describe('API client auth middleware', () => {
  it('sends the access token as a bearer header', async () => {
    const seen: string[] = []
    server.use(meAcceptingOnly('access-1', seen))
    startSession(tokenPair(1))

    await expect(unwrap(api.GET('/v1/me'))).resolves.toEqual(sampleUser)
    expect(seen).toEqual(['Bearer access-1'])
  })

  it('refreshes once on 401 and replays concurrent requests with the new token', async () => {
    let refreshes = 0
    server.use(
      meAcceptingOnly('access-2'),
      http.post(apiUrl('/v1/auth/refresh'), async ({ request }) => {
        refreshes += 1
        expect(await request.json()).toEqual({ refresh_token: 'refresh-1' })
        return HttpResponse.json(tokenPair(2))
      }),
    )
    startSession(tokenPair(1))

    const results = await Promise.all([
      unwrap(api.GET('/v1/me')),
      unwrap(api.GET('/v1/me')),
      unwrap(api.GET('/v1/me')),
    ])

    expect(results).toEqual([sampleUser, sampleUser, sampleUser])
    expect(refreshes).toBe(1)
    expect(getAccessToken()).toBe('access-2')
    expect(localStorage.getItem(REFRESH_TOKEN_KEY)).toBe('refresh-2')
  })

  it('replays the request body after a refresh', async () => {
    const bodies: unknown[] = []
    server.use(
      http.post(apiUrl('/v1/accounts'), async ({ request }) => {
        bodies.push(await request.json())
        return request.headers.get('Authorization') === 'Bearer access-2'
          ? HttpResponse.json({ id: 9 }, { status: 201 })
          : HttpResponse.json({}, { status: 401 })
      }),
    )
    startSession(tokenPair(1))

    await unwrap(api.POST('/v1/accounts', { body: { name: 'Banco A', type: 'checking', currency: 'COP' } }))
    expect(bodies).toHaveLength(2)
    expect(bodies[1]).toEqual(bodies[0])
  })

  it('ends the session when the refresh is rejected', async () => {
    server.use(
      meAcceptingOnly('never'),
      http.post(apiUrl('/v1/auth/refresh'), () =>
        HttpResponse.json({ error: { code: 'authentication_failed', message: 'Invalid' } }, { status: 401 }),
      ),
    )
    startSession(tokenPair(1))

    const error = await unwrap(api.GET('/v1/me')).catch((e: unknown) => e)
    expect(error).toBeInstanceOf(ApiError)
    expect((error as ApiError).status).toBe(401)
    expect(getSessionStatus()).toBe('anonymous')
    expect(localStorage.getItem(REFRESH_TOKEN_KEY)).toBeNull()
  })

  it('never tries to refresh for the login endpoint itself', async () => {
    let refreshes = 0
    server.use(
      http.post(apiUrl('/v1/auth/refresh'), () => {
        refreshes += 1
        return HttpResponse.json(tokenPair(3))
      }),
    )
    const result = await api.POST('/v1/auth/login', { body: { email: 'x@example.com', password: 'nope' } })
    expect(result.response.status).toBe(401)
    expect(refreshes).toBe(0)
  })
})
