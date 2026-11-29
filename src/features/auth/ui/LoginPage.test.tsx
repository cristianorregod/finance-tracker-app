import { screen } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'
import { REFRESH_TOKEN_KEY } from '@/shared/api/session'
import { apiUrl } from '@/test/api'
import { renderApp } from '@/test/render'
import { server } from '@/test/server'

describe('login', () => {
  it('sends anonymous visitors to the login screen', async () => {
    const { router } = renderApp({ route: '/', signedIn: false })
    expect(await screen.findByRole('heading', { name: 'Inicia sesión' })).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/login')
  })

  it('signs in and returns to the page that was requested', async () => {
    const { user, router } = renderApp({ route: '/', signedIn: false })
    await user.type(await screen.findByLabelText('Correo'), 'dev@example.com')
    await user.type(screen.getByLabelText('Contraseña'), 'correct-horse')
    await user.click(screen.getByRole('button', { name: 'Entrar' }))

    expect(await screen.findByRole('heading', { name: 'Ritmo del mes' })).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/')
    expect(localStorage.getItem(REFRESH_TOKEN_KEY)).toBe('refresh-1')
  })

  it('explains wrong credentials in Spanish', async () => {
    const { user } = renderApp({ route: '/login', signedIn: false })
    await user.type(await screen.findByLabelText('Correo'), 'dev@example.com')
    await user.type(screen.getByLabelText('Contraseña'), 'wrong')
    await user.click(screen.getByRole('button', { name: 'Entrar' }))

    expect(await screen.findByText('Correo o contraseña incorrectos.')).toBeInTheDocument()
    expect(localStorage.getItem(REFRESH_TOKEN_KEY)).toBeNull()
  })

  it('validates the form before calling the API', async () => {
    let calls = 0
    server.use(
      http.post(apiUrl('/v1/auth/login'), () => {
        calls += 1
        return HttpResponse.json({}, { status: 500 })
      }),
    )
    const { user } = renderApp({ route: '/login', signedIn: false })
    await user.click(await screen.findByRole('button', { name: 'Entrar' }))

    expect(screen.getByText('Escribe tu correo.')).toBeInTheDocument()
    expect(screen.getByText('Escribe tu contraseña.')).toBeInTheDocument()
    expect(calls).toBe(0)
  })

  it('resumes a stored session on reload', async () => {
    localStorage.setItem(REFRESH_TOKEN_KEY, 'refresh-old')
    renderApp({ route: '/', signedIn: false })
    expect(await screen.findByRole('heading', { name: 'Ritmo del mes' })).toBeInTheDocument()
    expect(localStorage.getItem(REFRESH_TOKEN_KEY)).toBe('refresh-2')
  })

  it('signs out and forgets the refresh token', async () => {
    const { user, router } = renderApp({ route: '/ajustes' })
    await user.click(await screen.findByRole('button', { name: 'Cerrar sesión' }))

    expect(await screen.findByRole('heading', { name: 'Inicia sesión' })).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/login')
    expect(localStorage.getItem(REFRESH_TOKEN_KEY)).toBeNull()
  })
})
