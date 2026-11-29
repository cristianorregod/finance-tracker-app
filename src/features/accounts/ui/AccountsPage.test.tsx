import { screen, within } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'
import type { CreateAccountBody } from '@/shared/api/types'
import { apiUrl } from '@/test/api'
import { db } from '@/test/db'
import { renderApp } from '@/test/render'
import { server } from '@/test/server'

const NBSP = '\u00a0'

function sectionTitled(name: string): HTMLElement {
  const section = screen.getByRole('heading', { name }).closest('section')
  if (!section) throw new Error(`No section titled ${name}`)
  return section
}

describe('accounts', () => {
  it('shows net worth, accounts by type and card figures', async () => {
    renderApp({ route: '/cuentas' })

    // 4.250.000 + 150.000 + 4.862.025 − 1.850.000
    expect(await screen.findByRole('heading', { name: `Patrimonio $${NBSP}7.412.025` })).toBeInTheDocument()
    expect(screen.getByText(`Dólares valorados a la TRM de $ 4.050 del vie 27 nov`)).toBeInTheDocument()

    const pesos = sectionTitled('Cuentas en pesos')
    expect(within(pesos).getByRole('link', { name: /Banco A/ })).toHaveAttribute('href', '/cuentas/1')

    const dollars = sectionTitled('Cuentas en dólares')
    expect(within(dollars).getByText(`US$ 1.200,50`)).toBeInTheDocument()
    expect(within(dollars).getByText(`≈ $ 4.862.025`)).toBeInTheDocument()

    const cards = sectionTitled('Tarjetas de crédito')
    expect(within(cards).getByText('Corte 20 · pago 5')).toBeInTheDocument()
    expect(within(cards).getByText(`$ 6.150.000`)).toBeInTheDocument()
    expect(within(cards).getByRole('meter', { name: 'Uso del cupo de Tarjeta Visa' })).toHaveAttribute(
      'aria-valuenow',
      '23',
    )
  })

  it('creates a credit card with its debt as a negative opening balance', async () => {
    let body: CreateAccountBody | undefined
    server.use(
      http.post(apiUrl('/v1/accounts'), async ({ request }) => {
        body = (await request.json()) as CreateAccountBody
        return HttpResponse.json({ ...db.accounts[3], id: 50, name: body.name }, { status: 201 })
      }),
    )
    const { user } = renderApp({ route: '/cuentas' })
    await user.click(await screen.findByRole('button', { name: '+ Nueva cuenta' }))
    const dialog = screen.getByRole('dialog', { name: 'Nueva cuenta' })
    await user.type(within(dialog).getByLabelText('Nombre'), 'Tarjeta Master')
    await user.selectOptions(within(dialog).getByLabelText('Tipo'), 'credit_card')
    await user.type(within(dialog).getByLabelText('Cupo'), '4.000.000')
    await user.type(within(dialog).getByLabelText('Día de corte'), '25')
    await user.type(within(dialog).getByLabelText('Día de pago'), '10')
    await user.type(within(dialog).getByLabelText(/Deuda actual/), '420k')
    await user.click(within(dialog).getByRole('button', { name: 'Crear cuenta' }))

    await screen.findByRole('heading', { name: /^Patrimonio/ })
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(body).toMatchObject({
      name: 'Tarjeta Master',
      type: 'credit_card',
      currency: 'COP',
      credit_limit: '4000000',
      statement_day: 25,
      payment_due_day: 10,
      opening_balance: '-420000',
    })
  })

  it('keeps the sheet open and explains a duplicate name', async () => {
    server.use(
      http.post(apiUrl('/v1/accounts'), () =>
        HttpResponse.json(
          { error: { code: 'conflict', message: 'An account with this name already exists' } },
          { status: 409 },
        ),
      ),
    )
    const { user } = renderApp({ route: '/cuentas' })
    await user.click(await screen.findByRole('button', { name: '+ Nueva cuenta' }))
    await user.type(screen.getByLabelText('Nombre'), 'Banco A')
    await user.click(screen.getByRole('button', { name: 'Crear cuenta' }))

    expect(await screen.findByText('Ya existe una cuenta con ese nombre.')).toBeInTheDocument()
    expect(screen.getByRole('dialog')).toBeInTheDocument()
  })

  it('shows an account, edits it and archives it', async () => {
    const { user } = renderApp({ route: '/cuentas/4' })
    expect(await screen.findByRole('heading', { name: 'Tarjeta Visa' })).toBeInTheDocument()
    expect(screen.getByText(`−$ 1.850.000`)).toBeInTheDocument()
    expect(screen.getByText('Día de corte').nextSibling).toHaveTextContent('20')

    await user.click(screen.getByRole('button', { name: 'Editar' }))
    const name = within(screen.getByRole('dialog', { name: 'Editar cuenta' })).getByLabelText('Nombre')
    await user.clear(name)
    await user.type(name, 'Visa Oro')
    await user.click(screen.getByRole('button', { name: 'Guardar cambios' }))
    expect(await screen.findByRole('heading', { name: 'Visa Oro' })).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Archivar' }))
    expect(await screen.findByText('Cuenta archivada')).toBeInTheDocument()
    expect(await screen.findByRole('button', { name: 'Desarchivar' })).toBeInTheDocument()
    expect(db.accounts[3]?.is_archived).toBe(true)
  })
})
