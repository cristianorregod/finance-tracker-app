import { screen, within } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { AdjustmentBody, CreateAccountBody } from '@/shared/api/types'
import { toDecimalString, toMinor } from '@/shared/lib/money'
import { apiUrl } from '@/test/api'
import { db, nextId } from '@/test/db'
import { makeAccount, makeTransaction } from '@/test/fixtures'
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
    await user.type(within(dialog).getByLabelText('Alias'), 'Master, mc')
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
      aliases: ['master', 'mc'],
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
    const editing = screen.getByRole('dialog', { name: 'Editar cuenta' })
    const name = within(editing).getByLabelText('Nombre')
    await user.clear(name)
    await user.type(name, 'Visa Oro')
    await user.type(within(editing).getByLabelText('Alias'), 'Visa, Débito 1234')
    await user.click(screen.getByRole('button', { name: 'Guardar cambios' }))
    expect(await screen.findByRole('heading', { name: 'Visa Oro' })).toBeInTheDocument()
    expect(db.accounts[3]?.aliases).toEqual(['visa', 'debito 1234'])
    await user.click(screen.getByRole('button', { name: 'Editar' }))
    expect(within(screen.getByRole('dialog', { name: 'Editar cuenta' })).getByLabelText('Alias')).toHaveValue(
      'visa, debito 1234',
    )
    await user.keyboard('{Escape}')

    await user.click(screen.getByRole('button', { name: 'Archivar' }))
    expect(await screen.findByText('Cuenta archivada')).toBeInTheDocument()
    expect(await screen.findByRole('button', { name: 'Desarchivar' })).toBeInTheDocument()
    expect(db.accounts[3]?.is_archived).toBe(true)
    // Archived accounts take no new movements, so they cannot be reconciled.
    expect(screen.queryByRole('button', { name: 'Conciliar saldo' })).not.toBeInTheDocument()
  })
})

const FUND_ID = 5

function addFund(): void {
  db.accounts.push(
    makeAccount({
      id: FUND_ID,
      name: 'Fondo Viaje',
      type: 'fund',
      balance: '320000',
      balance_base: '320000',
      color: '#00a05a',
    }),
  )
}

/** Record adjustment writes and apply them to the stored balance, as the real API would. */
function recordAdjustments(): AdjustmentBody[] {
  const bodies: AdjustmentBody[] = []
  server.use(
    http.post(apiUrl('/v1/transactions'), async ({ request }) => {
      const body = (await request.json()) as AdjustmentBody
      bodies.push(body)
      const account = db.accounts.find((item) => item.id === body.account_id)
      if (!account) return HttpResponse.json({ error: { code: 'not_found', message: 'Not found' } }, { status: 404 })
      const balance = toDecimalString(toMinor(account.balance) + toMinor(body.amount))
      Object.assign(account, { balance, balance_base: balance })
      const transaction = makeTransaction({
        id: nextId(),
        kind: 'adjustment',
        date: body.occurred_on ?? '2026-11-29',
        description: body.description,
        entries: [{ account_id: account.id, currency: 'COP', amount: body.amount, amount_base: body.amount }],
      })
      db.transactions.push(transaction)
      return HttpResponse.json(transaction, { status: 201 })
    }),
  )
  return bodies
}

describe('funds', () => {
  it('shows funds in their own group after the peso accounts', async () => {
    addFund()
    renderApp({ route: '/cuentas' })

    await screen.findByRole('heading', { name: /^Patrimonio/ })
    const funds = sectionTitled('Fondos')
    expect(within(funds).getByRole('link', { name: /Fondo Viaje/ })).toHaveAttribute('href', `/cuentas/${FUND_ID}`)
    expect(within(sectionTitled('Cuentas en pesos')).queryByText('Fondo Viaje')).not.toBeInTheDocument()
    const headings = screen.getAllByRole('heading', { level: 2 }).map((heading) => heading.textContent)
    expect(headings.slice(0, 4)).toEqual(['Cuentas en pesos', 'Fondos', 'Cuentas en dólares', 'Tarjetas de crédito'])
  })

  it('explains funds and dollar accounts behind info toggles', async () => {
    addFund()
    const { user } = renderApp({ route: '/cuentas' })
    await screen.findByRole('heading', { name: /^Patrimonio/ })

    const funds = sectionTitled('Fondos')
    const toggle = within(funds).getByRole('button', { name: 'Qué es un fondo' })
    const note = within(funds).getByText(/^Dinero apartado para un fin/)
    expect(toggle).toHaveAttribute('aria-expanded', 'false')
    expect(note).not.toBeVisible()
    const region = document.getElementById(toggle.getAttribute('aria-controls')!)
    expect(region).toContainElement(note)

    await user.click(toggle)
    expect(toggle).toHaveAttribute('aria-expanded', 'true')
    expect(note).toBeVisible()
    await user.click(toggle)
    expect(toggle).toHaveAttribute('aria-expanded', 'false')
    expect(note).not.toBeVisible()

    const dollars = sectionTitled('Cuentas en dólares')
    const dollarsToggle = within(dollars).getByRole('button', { name: 'Sobre las cuentas en dólares' })
    const dollarsNote = within(dollars).getByText(/^Los rendimientos se registran como ingresos en USD/)
    expect(dollarsNote).not.toBeVisible()
    await user.click(dollarsToggle)
    expect(dollarsToggle).toHaveAttribute('aria-expanded', 'true')
    expect(dollarsNote).toBeVisible()
  })

  it('creates a fund from the account form', async () => {
    let body: CreateAccountBody | undefined
    server.use(
      http.post(apiUrl('/v1/accounts'), async ({ request }) => {
        body = (await request.json()) as CreateAccountBody
        return HttpResponse.json(makeAccount({ id: 60, name: body.name, type: 'fund' }), { status: 201 })
      }),
    )
    const { user } = renderApp({ route: '/cuentas' })
    await user.click(await screen.findByRole('button', { name: '+ Nueva cuenta' }))
    const dialog = screen.getByRole('dialog', { name: 'Nueva cuenta' })
    const type = within(dialog).getByLabelText('Tipo')
    const options = within(type)
      .getAllByRole('option')
      .map((option) => option.textContent)
    expect(options.slice(0, 3)).toEqual(['Cuenta corriente', 'Ahorros', 'Fondo'])
    await user.type(within(dialog).getByLabelText('Nombre'), 'Fondo Viaje')
    await user.selectOptions(type, 'fund')
    await user.click(within(dialog).getByRole('button', { name: 'Crear cuenta' }))

    await screen.findByRole('heading', { name: /^Patrimonio/ })
    expect(body).toMatchObject({ name: 'Fondo Viaje', type: 'fund', currency: 'COP', opening_balance: null })
    expect(body).not.toHaveProperty('credit_limit')
  })
})

describe('reconcile balance', () => {
  beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: true, toFake: ['Date'] })
    vi.setSystemTime(new Date('2026-11-29T15:00:00Z'))
  })
  afterEach(() => vi.useRealTimers())

  async function openReconcile(route: string) {
    const view = renderApp({ route })
    await view.user.click(await screen.findByRole('button', { name: 'Conciliar saldo' }))
    return { ...view, dialog: screen.getByRole('dialog', { name: 'Conciliar saldo' }) }
  }

  it('records the difference on a fund as an adjustment dated today', async () => {
    addFund()
    const bodies = recordAdjustments()
    const { user, dialog } = await openReconcile(`/cuentas/${FUND_ID}`)
    expect(within(dialog).getByText('Saldo según la app').nextSibling?.textContent).toBe(`$${NBSP}320.000`)

    await user.type(within(dialog).getByLabelText('Saldo real'), '335.500')
    const status = within(dialog).getByRole('status')
    expect(within(status).getByText('Diferencia').nextSibling?.textContent).toBe(`+$${NBSP}15.500`)
    expect(within(status).getByText('El saldo sube $ 15.500.')).toBeInTheDocument()
    await user.click(within(dialog).getByRole('button', { name: 'Registrar ajuste' }))

    expect(await screen.findByText('Saldo conciliado: ajuste de +$ 15.500')).toBeInTheDocument()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(bodies).toEqual([
      {
        kind: 'adjustment',
        account_id: FUND_ID,
        amount: '15500',
        description: 'Ajuste de conciliación',
        occurred_on: '2026-11-29',
      },
    ])
    // The ledger queries are refetched: the new balance and the adjustment in the movements.
    expect(await screen.findByText('$ 335.500')).toBeInTheDocument()
    const movements = sectionTitled('Movimientos')
    expect(await within(movements).findByText('Ajuste de conciliación')).toBeInTheDocument()
    expect(within(movements).getByText('Ajuste · Fondo Viaje')).toBeInTheDocument()
  })

  it('says when the balance already matches and records nothing', async () => {
    addFund()
    const bodies = recordAdjustments()
    const { user, dialog } = await openReconcile(`/cuentas/${FUND_ID}`)

    await user.type(within(dialog).getByLabelText('Saldo real'), '320k')
    await user.keyboard('[Enter]')

    expect(within(dialog).getByText('El saldo ya cuadra: no hace falta un ajuste.')).toBeInTheDocument()
    expect(within(dialog).getByRole('button', { name: 'Registrar ajuste' })).toBeDisabled()
    expect(screen.getByRole('dialog', { name: 'Conciliar saldo' })).toBeInTheDocument()
    expect(bodies).toEqual([])
  })

  it('turns the real debt of a card into a negative balance', async () => {
    const bodies = recordAdjustments()
    const { user, dialog } = await openReconcile('/cuentas/4')
    expect(within(dialog).getByText('Deuda según la app').nextSibling?.textContent).toBe(`$${NBSP}1.850.000`)

    await user.type(within(dialog).getByLabelText('Deuda real'), '1.800.000')
    expect(within(dialog).getByText('La deuda baja $ 50.000.')).toBeInTheDocument()
    await user.click(within(dialog).getByRole('button', { name: 'Registrar ajuste' }))

    expect(await screen.findByText('Saldo conciliado: ajuste de +$ 50.000')).toBeInTheDocument()
    expect(await screen.findByText('−$ 1.800.000')).toBeInTheDocument()
    expect(bodies.map((body) => [body.account_id, body.amount])).toEqual([[4, '50000']])
  })

  it('asks for a valid amount', async () => {
    addFund()
    const bodies = recordAdjustments()
    const { user, dialog } = await openReconcile(`/cuentas/${FUND_ID}`)

    await user.type(within(dialog).getByLabelText('Saldo real'), 'mucho')
    await user.click(within(dialog).getByRole('button', { name: 'Registrar ajuste' }))

    expect(within(dialog).getByText('Escribe un monto válido.')).toBeInTheDocument()
    expect(bodies).toEqual([])
  })
})
