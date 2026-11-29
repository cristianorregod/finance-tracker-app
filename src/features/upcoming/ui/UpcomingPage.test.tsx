import { screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { db } from '@/test/db'
import { seedUpcomingRecipe } from '@/test/recipes'
import { renderApp } from '@/test/render'

const row = (name: RegExp) => screen.getByRole('group', { name })

describe('upcoming payments', () => {
  it('lists recurrences and card payments by date, overdue first', async () => {
    seedUpcomingRecipe()
    renderApp({ route: '/proximos' })

    expect(await screen.findByText('5 pendientes · 1 atrasado')).toBeInTheDocument()
    const panel = screen.getByRole('heading', { name: 'Próximos pagos', level: 2 }).closest('section')!
    expect(within(panel).getAllByRole('group').map((group) => group.getAttribute('aria-label'))).toEqual([
      'Arriendo, 25 nov',
      'Salario, 30 nov',
      'Crédito vehículo, 5 dic',
      'Pago Tarjeta Visa, 5 dic',
      'Servicios, 10 dic',
    ])
    expect(within(row(/^Arriendo/)).getByText('Atrasado · Banco A')).toBeInTheDocument()
    expect(within(row(/^Salario/)).getByText('Parece registrado: Salario · 30 nov · $ 2.500.000')).toBeInTheDocument()
    expect(within(row(/^Crédito vehículo/)).getByText('Cuota 28 de 60 · Banco A')).toBeInTheDocument()
    expect(within(row(/^Pago Tarjeta Visa/)).getByText('Extracto del 20 nov (estimado) · Tarjeta Visa')).toBeInTheDocument()
    expect(within(row(/^Servicios/)).getByText('≈ $ 180.000')).toBeInTheDocument()
  })

  it('confirms with one tap and undoes it', async () => {
    seedUpcomingRecipe()
    const { user } = renderApp({ route: '/proximos' })
    await user.click(within(await screen.findByRole('group', { name: /^Arriendo/ })).getByRole('button', { name: 'Confirmar' }))

    expect(await screen.findByText('Arriendo pagado')).toBeInTheDocument()
    const created = db.transactions.find((transaction) => transaction.source === 'recurrence')
    expect(created).toMatchObject({ kind: 'expense', category_id: 21, occurred_on: '2026-11-25', source_ref: '91:2026-11-25' })
    await waitFor(() => expect(screen.queryByRole('group', { name: /^Arriendo/ })).not.toBeInTheDocument())

    await user.click(screen.getByRole('button', { name: 'Deshacer' }))
    expect(await screen.findByRole('group', { name: /^Arriendo/ })).toBeInTheDocument()
    expect(db.transactions.some((transaction) => transaction.id === created?.id)).toBe(false)
    expect(db.occurrences).toEqual([])
  })

  it('links the movement already registered with “Es este” (recetario 4.6)', async () => {
    seedUpcomingRecipe()
    const count = db.transactions.length
    const { user } = renderApp({ route: '/proximos' })
    await user.click(within(await screen.findByRole('group', { name: /^Salario/ })).getByRole('button', { name: 'Es este' }))

    expect(await screen.findByText('Salario: vinculado con el movimiento que ya estaba registrado')).toBeInTheDocument()
    expect(db.occurrences).toEqual([{ recurrence_id: 90, due_on: '2026-11-30', status: 'confirmed', transaction_id: 701 }])
    expect(db.transactions).toHaveLength(count)

    await user.click(screen.getByRole('button', { name: 'Deshacer' }))
    expect(await screen.findByRole('group', { name: /^Salario/ })).toBeInTheDocument()
    expect(db.occurrences).toEqual([])
    expect(db.transactions).toHaveLength(count)
  })

  it('skips a payment and undoes it', async () => {
    seedUpcomingRecipe()
    const { user } = renderApp({ route: '/proximos' })
    await user.click(within(await screen.findByRole('group', { name: /^Servicios/ })).getByRole('button', { name: 'Omitir' }))
    expect(await screen.findByText('Servicios omitido')).toBeInTheDocument()
    await waitFor(() => expect(screen.queryByRole('group', { name: /^Servicios/ })).not.toBeInTheDocument())
    await user.click(screen.getByRole('button', { name: 'Deshacer' }))
    expect(await screen.findByRole('group', { name: /^Servicios/ })).toBeInTheDocument()
  })

  it('confirms with another amount and date from the sheet', async () => {
    seedUpcomingRecipe()
    const { user } = renderApp({ route: '/proximos' })
    await user.click(within(await screen.findByRole('group', { name: /^Arriendo/ })).getByRole('button', { name: 'Arriendo' }))

    const sheet = screen.getByRole('dialog', { name: 'Arriendo' })
    const amount = within(sheet).getByLabelText('Monto')
    expect(amount).toHaveValue('2.000.000')
    await user.clear(amount)
    await user.type(amount, '2.050.000')
    const date = within(sheet).getByLabelText('Fecha')
    await user.clear(date)
    await user.type(date, '2026-11-24')
    await user.click(within(sheet).getByRole('button', { name: 'Confirmar' }))

    expect(await screen.findByText('Arriendo pagado')).toBeInTheDocument()
    expect(db.transactions.find((transaction) => transaction.source === 'recurrence')).toMatchObject({
      occurred_on: '2026-11-24',
      entries: [expect.objectContaining({ amount: '-2050000' })],
    })
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  })

  it('pays a card statement from its estimated amount due', async () => {
    seedUpcomingRecipe()
    const { user } = renderApp({ route: '/proximos' })
    await user.click(within(await screen.findByRole('group', { name: /^Pago Tarjeta Visa/ })).getByRole('button', { name: 'Pagar' }))
    const sheet = await screen.findByRole('dialog', { name: 'Nuevo movimiento' })
    expect(await within(sheet).findByRole('textbox', { name: 'Monto' })).toHaveValue('1.610.000')
    expect(within(sheet).getByLabelText('Hacia')).toHaveValue('4')
  })

  it('shows the first payments on Inicio with a link to all of them', async () => {
    seedUpcomingRecipe()
    renderApp({ route: '/' })
    const panel = (await screen.findByRole('heading', { name: 'Próximos pagos' })).closest('section')!
    expect(await within(panel).findByRole('group', { name: 'Arriendo, 25 nov' })).toBeInTheDocument()
    expect(within(panel).getByRole('link', { name: 'Ver todos' })).toHaveAttribute('href', '/proximos')
  })
})
