import { screen, waitFor, within } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { triggerToastAction, getToast } from '@/shared/ui/molecules/toast-store'
import { apiUrl } from '@/test/api'
import { db } from '@/test/db'
import { renderApp } from '@/test/render'
import { server } from '@/test/server'
import { LAST_ACCOUNTS_KEY } from '../model/defaults'

/** Capture every write the API receives. */
function recordWrites() {
  const writes: { method: string; path: string; body: unknown }[] = []
  server.events.on('request:start', ({ request }) => {
    if (request.method === 'GET') return
    const url = new URL(request.url)
    void request
      .clone()
      .text()
      .then((text) => writes.push({ method: request.method, path: url.pathname + url.search, body: text ? JSON.parse(text) : null }))
  })
  return writes
}

async function openNewEntry() {
  const view = renderApp({ route: '/movimientos' })
  await screen.findByText('Café')
  const [fab] = screen.getAllByRole('button', { name: /Nuevo movimiento/ })
  await view.user.click(fab!)
  const sheet = await screen.findByRole('dialog', { name: 'Nuevo movimiento' })
  await within(sheet).findByRole('textbox', { name: 'Monto' })
  return { ...view, sheet }
}

describe('quick entry', () => {
  beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: true, toFake: ['Date'] })
    vi.setSystemTime(new Date('2026-11-28T15:00:00Z'))
  })
  afterEach(() => vi.useRealTimers())

  it('fills amount, category and account from "45k almuerzo visa" and saves an expense', async () => {
    const writes = recordWrites()
    const { user, sheet, router } = await openNewEntry()
    expect(router.state.location.search).toBe('?nuevo=gasto')
    expect(within(sheet).getByRole('textbox', { name: 'Monto' })).toHaveFocus()

    await user.type(within(sheet).getByRole('textbox', { name: 'Registro por texto' }), '45k almuerzo visa')
    await user.click(within(sheet).getByRole('button', { name: 'Usar' }))

    expect(within(sheet).getByRole('textbox', { name: 'Monto' })).toHaveValue('45k')
    expect(within(sheet).getByText('= $ 45.000')).toBeInTheDocument()
    expect(within(sheet).getByRole('button', { name: 'Restaurantes' })).toHaveAttribute('aria-pressed', 'true')
    expect(within(sheet).getByRole('button', { name: 'Tarjeta Visa' })).toHaveAttribute('aria-pressed', 'true')
    expect(within(sheet).getByLabelText('Descripción')).toHaveValue('Almuerzo')
    expect(within(sheet).getByLabelText('Fecha')).toHaveValue('2026-11-28')

    await user.click(within(sheet).getByRole('button', { name: 'Guardar' }))
    expect(await screen.findByText('Gasto guardado')).toBeInTheDocument()
    // Closing goes back in history, which settles asynchronously.
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(writes).toEqual([
      {
        method: 'POST',
        path: '/v1/transactions',
        body: {
          kind: 'expense',
          occurred_on: '2026-11-28',
          amount: '45000',
          account_id: 4,
          category_id: 32,
          description: 'Almuerzo',
        },
      },
    ])
    expect(JSON.parse(localStorage.getItem(LAST_ACCOUNTS_KEY)!)).toEqual({ expense: 4 })

    // Undo deletes what was just created.
    const created = db.transactions.at(-1)!
    triggerToastAction(getToast()!.id)
    await waitFor(() => expect(db.transactions.some((t) => t.id === created.id)).toBe(false))
  })

  it('says what the quick text is missing and validates before saving', async () => {
    const { user, sheet } = await openNewEntry()
    await user.type(within(sheet).getByRole('textbox', { name: 'Registro por texto' }), 'cosas varias')
    await user.click(within(sheet).getByRole('button', { name: 'Usar' }))
    expect(within(sheet).getByRole('alert')).toHaveTextContent('No encontré el monto: escríbelo arriba.')

    await user.type(within(sheet).getByRole('textbox', { name: 'Monto' }), '20000')
    await user.click(within(sheet).getByRole('button', { name: 'Guardar' }))
    expect(within(sheet).getByRole('alert')).toHaveTextContent('Elige una categoría.')
  })

  it('saves a split purchase as one batch once the lines add up', async () => {
    const writes = recordWrites()
    const { user, sheet } = await openNewEntry()
    await user.type(within(sheet).getByRole('textbox', { name: 'Monto' }), '228.000')
    await user.type(within(sheet).getByLabelText('Descripción'), 'Supermercado')
    await user.click(within(sheet).getByRole('checkbox', { name: 'Dividir entre categorías' }))
    expect(within(sheet).queryByRole('group', { name: 'Categoría' })).not.toBeInTheDocument()

    await user.type(within(sheet).getByRole('textbox', { name: 'Monto de la línea 1' }), '182k')
    await user.selectOptions(within(sheet).getByRole('combobox', { name: 'Categoría de la línea 1' }), '31')
    await user.type(within(sheet).getByRole('textbox', { name: 'Monto de la línea 2' }), '40k')
    await user.selectOptions(within(sheet).getByRole('combobox', { name: 'Categoría de la línea 2' }), '52')
    expect(within(sheet).getByText('Por asignar: $ 6.000')).toBeInTheDocument()

    await user.click(within(sheet).getByRole('button', { name: 'Guardar' }))
    expect(within(sheet).getByRole('alert')).toHaveTextContent('Las líneas suman $ 222.000 y el total es $ 228.000.')

    const second = within(sheet).getByRole('textbox', { name: 'Monto de la línea 2' })
    await user.clear(second)
    await user.type(second, '46k')
    expect(within(sheet).getByText('Todo asignado')).toBeInTheDocument()
    expect(within(sheet).getByRole('alert')).toBeEmptyDOMElement()
    await user.click(within(sheet).getByRole('button', { name: 'Guardar' }))

    expect(await screen.findByText('Compra dividida guardada en 2 líneas')).toBeInTheDocument()
    expect(writes).toHaveLength(1)
    expect(writes[0]).toMatchObject({
      method: 'POST',
      path: '/v1/transactions/batch',
      body: {
        transactions: [
          { kind: 'expense', account_id: 1, category_id: 31, amount: '182000', description: 'Supermercado' },
          { kind: 'expense', account_id: 1, category_id: 52, amount: '46000', description: 'Supermercado' },
        ],
      },
    })
  })

  it('records a cross-currency transfer with both amounts and the implied rate', async () => {
    const writes = recordWrites()
    const { user, sheet } = await openNewEntry()
    await user.click(within(sheet).getByRole('button', { name: 'Transferir' }))
    expect(within(sheet).getByLabelText('Desde')).toHaveValue('1')
    await user.selectOptions(within(sheet).getByLabelText('Hacia'), '3')
    expect(within(sheet).getByText('La tasa queda implícita con los dos montos.')).toBeInTheDocument()

    await user.type(within(sheet).getByRole('textbox', { name: 'Monto' }), '2.025.000')
    await user.click(within(sheet).getByRole('button', { name: 'Guardar' }))
    expect(within(sheet).getByRole('alert')).toHaveTextContent('Indica cuánto recibes en USD.')

    await user.type(within(sheet).getByLabelText('Recibes en USD'), '500')
    expect(within(sheet).getByText('Tasa implícita: $ 4.050 por dólar')).toBeInTheDocument()
    await user.type(within(sheet).getByLabelText('Descripción'), 'Compra de dólares')
    await user.click(within(sheet).getByRole('button', { name: 'Guardar' }))

    expect(await screen.findByText('Transferencia guardada')).toBeInTheDocument()
    expect(writes[0]).toMatchObject({
      path: '/v1/transactions',
      body: {
        kind: 'transfer',
        from_account_id: 1,
        to_account_id: 3,
        amount: '2025000',
        to_amount: '500',
        description: 'Compra de dólares',
      },
    })
  })

  it('shows the peso value of a USD expense with the rate of its date', async () => {
    const { user, sheet } = await openNewEntry()
    await user.click(within(sheet).getByRole('button', { name: 'Billetera USD' }))
    await user.type(within(sheet).getByRole('textbox', { name: 'Monto' }), '12,99')
    expect(within(sheet).getByText('≈ $ 52.610 con la TRM del día')).toBeInTheDocument()
  })

  it('prefills a card payment from Cuentas', async () => {
    const writes = recordWrites()
    const { user } = renderApp({ route: '/cuentas' })
    await user.click(await screen.findByRole('button', { name: 'Pagar Tarjeta Visa' }))
    const sheet = await screen.findByRole('dialog', { name: 'Nuevo movimiento' })
    expect(within(sheet).getByRole('button', { name: 'Transferir' })).toHaveAttribute('aria-pressed', 'true')
    // The estimated amount due of the 20 nov statement, not the whole debt.
    expect(within(sheet).getByRole('textbox', { name: 'Monto' })).toHaveValue('1.610.000')
    expect(within(sheet).getByLabelText('Desde')).toHaveValue('1')
    expect(within(sheet).getByLabelText('Hacia')).toHaveValue('4')
    expect(within(sheet).getByLabelText('Descripción')).toHaveValue('Pago tarjeta Tarjeta Visa')

    await user.click(within(sheet).getByRole('button', { name: 'Guardar' }))
    expect(await screen.findByText('Transferencia guardada')).toBeInTheDocument()
    expect(writes[0]?.body).toMatchObject({ kind: 'transfer', from_account_id: 1, to_account_id: 4, amount: '1610000' })
  })

  it('edits a movement from its detail sheet and can undo the edit', async () => {
    const writes = recordWrites()
    const { user } = renderApp({ route: '/movimientos?tx=9' })
    const detail = await screen.findByRole('dialog', { name: 'Movimiento' })
    await user.click(await within(detail).findByRole('button', { name: 'Editar' }))

    const sheet = await screen.findByRole('dialog', { name: 'Editar movimiento' })
    expect(within(sheet).queryByRole('group', { name: 'Tipo de movimiento' })).not.toBeInTheDocument()
    const amount = await within(sheet).findByRole('textbox', { name: 'Monto' })
    expect(amount).toHaveValue('12.000')
    await user.clear(amount)
    await user.type(amount, '15000')
    await user.click(within(sheet).getByRole('button', { name: 'Guardar cambios' }))

    expect(await screen.findByText('Cambios guardados')).toBeInTheDocument()
    expect(writes[0]).toMatchObject({
      method: 'PATCH',
      path: '/v1/transactions/9',
      body: { amount: '15000', account_id: 4, category_id: 32, occurred_on: '2026-11-28', description: 'Café' },
    })
    triggerToastAction(getToast()!.id)
    await waitFor(() => expect(writes[1]).toMatchObject({ method: 'PATCH', body: { amount: '12000' } }))
  })

  it('keeps the sheet open with the server error', async () => {
    server.use(
      http.post(apiUrl('/v1/transactions'), () =>
        HttpResponse.json({ error: { code: 'exchange_rate_missing', message: 'No rate' } }, { status: 422 }),
      ),
    )
    const { user, sheet } = await openNewEntry()
    await user.type(within(sheet).getByRole('textbox', { name: 'Registro por texto' }), '10k cafe')
    await user.click(within(sheet).getByRole('button', { name: 'Usar' }))
    await user.click(within(sheet).getByRole('button', { name: 'Guardar' }))
    expect(await within(sheet).findByText(/Falta la tasa de cambio/)).toBeInTheDocument()
  })
})
