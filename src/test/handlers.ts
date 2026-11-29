import { http, HttpResponse } from 'msw'
import { apiUrl } from './api'
import { sampleUser, tokenPair } from './fixtures'

const unauthorized = () =>
  HttpResponse.json({ error: { code: 'authentication_failed', message: 'Not authenticated' } }, { status: 401 })

export const authHandlers = [
  http.post(apiUrl('/v1/auth/login'), async ({ request }) => {
    const body = (await request.json()) as { email: string; password: string }
    if (body.email === sampleUser.email && body.password === 'correct-horse') {
      return HttpResponse.json(tokenPair(1))
    }
    return HttpResponse.json(
      { error: { code: 'authentication_failed', message: 'Invalid email or password' } },
      { status: 401 },
    )
  }),
  http.post(apiUrl('/v1/auth/refresh'), async ({ request }) => {
    const body = (await request.json()) as { refresh_token: string }
    return body.refresh_token.startsWith('refresh-') ? HttpResponse.json(tokenPair(2)) : unauthorized()
  }),
  http.post(apiUrl('/v1/auth/logout'), () => new HttpResponse(null, { status: 204 })),
  http.get(apiUrl('/v1/me'), ({ request }) =>
    request.headers.get('Authorization')?.startsWith('Bearer ') ? HttpResponse.json(sampleUser) : unauthorized(),
  ),
]

export const handlers = [...authHandlers]
