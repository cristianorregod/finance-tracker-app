import { screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { db } from '@/test/db'
import { makeApiKey } from '@/test/fixtures'
import { renderApp } from '@/test/render'
import {
  emptyKeyForm,
  expiresAtFor,
  expiryLabel,
  lastUsedLabel,
  toCreateKeyBody,
  validateKeyForm,
} from '../model/api-keys'

const NOW = new Date('2026-11-28T15:00:00Z')

describe('api keys model', () => {
  it('turns the expiry choice into a UTC timestamp', () => {
    expect(expiresAtFor('never', NOW)).toBeNull()
    expect(expiresAtFor('30', NOW)).toBe('2026-12-28T15:00:00.000Z')
    expect(expiresAtFor('365', NOW)).toBe('2027-11-28T15:00:00.000Z')
  })

  it('builds the request with trimmed name and scopes in a stable order', () => {
    const values = { name: '  Reloj ', scopes: ['reports:read', 'transactions:write'] as const, expiry: '90' as const }
    expect(toCreateKeyBody({ ...values, scopes: [...values.scopes] }, NOW)).toEqual({
      name: 'Reloj',
      scopes: ['transactions:write', 'reports:read'],
      expires_at: '2027-02-26T15:00:00.000Z',
    })
  })

  it('requires a name and at least one scope', () => {
    expect(validateKeyForm(emptyKeyForm())).toEqual({})
    expect(validateKeyForm({ name: ' ', scopes: [], expiry: 'never' })).toEqual({
      name: 'Escribe un nombre.',
      scopes: 'Elige al menos un permiso.',
    })
  })

  it('describes last use and expiry in Bogota days', () => {
    expect(lastUsedLabel({ last_used_at: null })).toBe('sin uso')
    // 03:00 UTC is still the previous evening in Bogota.
    expect(lastUsedLabel({ last_used_at: '2026-11-29T03:00:00Z' })).toBe('último uso sáb 28 nov 2026')
    expect(expiryLabel({ expires_at: null }, NOW)).toBe('sin vencimiento')
    expect(expiryLabel({ expires_at: '2026-12-28T15:00:00Z' }, NOW)).toBe('vence lun 28 dic 2026')
    expect(expiryLabel({ expires_at: '2026-11-01T15:00:00Z' }, NOW)).toBe('vencida')
  })
})

describe('api keys page', () => {
  it('lists each key with its prefix, scopes, last use and expiry', async () => {
    db.apiKeys.push(
      makeApiKey({
        id: 2,
        name: 'Reloj',
        prefix: 'ftk_zz99yy88',
        scopes: ['transactions:read', 'reports:read'],
        last_used_at: null,
        expires_at: '2026-01-01T00:00:00Z',
      }),
    )
    renderApp({ route: '/ajustes/api-keys' })

    const list = await screen.findByRole('list', { name: 'API keys' })
    const [first, second] = within(list).getAllByRole('listitem')
    expect(first).toHaveTextContent('Atajos de iPhone')
    expect(first).toHaveTextContent('Registrar movimientos')
    expect(first).toHaveTextContent('último uso sáb 28 nov 2026')
    expect(first).toHaveTextContent('sin vencimiento')
    expect(first).toHaveTextContent('ftk_ab12cd34_••••••••')
    expect(second).toHaveTextContent('Ver movimientos · Ver reportes')
    expect(second).toHaveTextContent('sin uso · vencida')
  })

  it('creates a key and shows it only once', async () => {
    const { user } = renderApp({ route: '/ajustes/api-keys' })
    await user.click(await screen.findByRole('button', { name: 'Crear API key' }))
    const sheet = screen.getByRole('dialog', { name: 'Nueva API key' })
    const name = within(sheet).getByLabelText('Nombre')
    expect(name).toHaveValue('Atajos de iPhone')
    await user.clear(name)
    await user.type(name, 'iPhone personal')
    await user.click(within(sheet).getByRole('checkbox', { name: /Ver reportes/ }))
    await user.selectOptions(within(sheet).getByLabelText('Vencimiento'), '90 días')
    await user.click(within(sheet).getByRole('button', { name: 'Crear API key' }))

    const created = await screen.findByRole('dialog', { name: 'API key creada' })
    expect(within(created).getByText(/no se volverá a mostrar/)).toBeInTheDocument()
    const secret = db.apiKeys[0]!
    const plaintext = `${secret.prefix}_sample-secret-${secret.id}`
    expect(within(created).getByText(plaintext)).toBeInTheDocument()
    expect(secret).toMatchObject({ name: 'iPhone personal', scopes: ['transactions:write', 'reports:read'] })
    expect(secret.expires_at).not.toBeNull()

    const copy = within(created).getByRole('button', { name: 'Copiar clave' })
    expect(copy).toHaveFocus()
    await user.click(copy)
    expect(await screen.findByText('Clave copiada')).toBeInTheDocument()
    expect(await navigator.clipboard.readText()).toBe(plaintext)

    await user.click(within(created).getByRole('button', { name: 'Listo, ya la copié' }))
    expect(screen.queryByText(plaintext)).not.toBeInTheDocument()
    expect(await screen.findByText('iPhone personal')).toBeInTheDocument()
    expect(screen.getByText(`${secret.prefix}_••••••••`)).toBeInTheDocument()
  })

  it('validates the form before calling the API', async () => {
    const { user } = renderApp({ route: '/ajustes/api-keys' })
    await user.click(await screen.findByRole('button', { name: 'Crear API key' }))
    const sheet = screen.getByRole('dialog', { name: 'Nueva API key' })
    await user.clear(within(sheet).getByLabelText('Nombre'))
    await user.click(within(sheet).getByRole('checkbox', { name: /Registrar movimientos/ }))
    await user.click(within(sheet).getByRole('button', { name: 'Crear API key' }))

    expect(within(sheet).getByText('Escribe un nombre.')).toBeInTheDocument()
    expect(within(sheet).getByText('Elige al menos un permiso.')).toBeInTheDocument()
    expect(db.apiKeys).toHaveLength(1)
  })

  it('revokes a key after confirming', async () => {
    const { user } = renderApp({ route: '/ajustes/api-keys' })
    await user.click(await screen.findByRole('button', { name: 'Revocar Atajos de iPhone' }))
    let dialog = screen.getByRole('dialog', { name: '¿Revocar «Atajos de iPhone»?' })
    expect(within(dialog).getByText(/dejarán de funcionar/)).toBeInTheDocument()
    await user.click(within(dialog).getByRole('button', { name: 'Cancelar' }))
    expect(db.apiKeys).toHaveLength(1)

    await user.click(screen.getByRole('button', { name: 'Revocar Atajos de iPhone' }))
    dialog = screen.getByRole('dialog', { name: '¿Revocar «Atajos de iPhone»?' })
    await user.click(within(dialog).getByRole('button', { name: 'Revocar' }))

    expect(await screen.findByText('API key revocada')).toBeInTheDocument()
    expect(await screen.findByText('Sin API keys.')).toBeInTheDocument()
    expect(db.apiKeys).toHaveLength(0)
  })

  it('is reachable from Ajustes', async () => {
    const { user } = renderApp({ route: '/ajustes' })
    await user.click(await screen.findByRole('link', { name: /API keys/ }))
    expect(await screen.findByRole('heading', { name: 'API keys', level: 1 })).toBeInTheDocument()
  })
})
