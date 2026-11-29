import { screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { renderApp } from '@/test/render'
import { shortcutValues } from '../model/shortcuts'

describe('shortcut values', () => {
  it('points at the quick entries endpoint of the configured API', () => {
    expect(shortcutValues('https://api.example.com/')).toEqual({
      url: 'https://api.example.com/v1/quick-entries',
      method: 'POST',
      authHeader: 'Authorization',
      authValue: 'Bearer ',
      idempotencyHeader: 'Idempotency-Key',
    })
  })
})

describe('shortcuts guide', () => {
  it('explains both flows with copyable values', async () => {
    const { user } = renderApp({ route: '/ajustes/atajos' })

    expect(await screen.findByRole('heading', { name: 'Atajos de iPhone', level: 1 })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'a) «Oye Siri, gasto»' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'b) Compras con Apple Pay' })).toBeInTheDocument()
    expect(screen.getByText('http://api.test/v1/quick-entries')).toBeInTheDocument()
    expect(screen.getByText(/Solicitar entrada/)).toBeInTheDocument()
    expect(screen.getByText(/Mostrar notificación/)).toBeInTheDocument()
    const wallet = screen.getByRole('heading', { name: 'b) Compras con Apple Pay' }).closest('section')!
    for (const field of ['amount', 'merchant', 'card']) {
      expect(within(wallet).getByText(field)).toBeInTheDocument()
    }

    await user.click(screen.getByRole('button', { name: 'Copiar URL' }))
    expect(await screen.findByText('Copiado')).toBeInTheDocument()
    expect(await navigator.clipboard.readText()).toBe('http://api.test/v1/quick-entries')

    await user.click(screen.getByRole('button', { name: 'Copiar encabezado' }))
    expect(await navigator.clipboard.readText()).toBe('Authorization')
  })

  it('links to API keys and is reachable from Ajustes', async () => {
    const { user } = renderApp({ route: '/ajustes' })
    await user.click(await screen.findByRole('link', { name: /^Atajos de iPhone/ }))
    expect(await screen.findByRole('heading', { name: 'Atajos de iPhone', level: 1 })).toBeInTheDocument()

    await user.click(screen.getByRole('link', { name: 'API keys' }))
    expect(await screen.findByRole('heading', { name: 'API keys', level: 1 })).toBeInTheDocument()
    await user.click(screen.getByRole('link', { name: 'Atajos de iPhone' }))
    expect(await screen.findByRole('heading', { name: 'Atajos de iPhone', level: 1 })).toBeInTheDocument()
  })
})
