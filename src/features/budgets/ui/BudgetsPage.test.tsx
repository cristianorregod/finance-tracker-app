import { screen, waitFor, within } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { BudgetLineBody, PutBudgetLineBody } from '@/shared/api/types'
import { apiUrl } from '@/test/api'
import { db } from '@/test/db'
import { makeTransaction } from '@/test/fixtures'
import { renderApp } from '@/test/render'
import { seedFundRecipe, seedPaceRecipe } from '@/test/recipes'
import { server } from '@/test/server'

const NBSP = ' '
const today = (date: string) => vi.setSystemTime(new Date(`${date}T15:00:00Z`))

function group(name: string): HTMLElement {
  return screen.getByRole('region', { name })
}

describe('budgets', () => {
  beforeEach(() => vi.useFakeTimers({ shouldAdvanceTime: true, toFake: ['Date'] }))
  afterEach(() => vi.useRealTimers())

  it('shows the lines with spending, today’s pace and the fortnights (recetario 4.1)', async () => {
    seedPaceRecipe()
    today('2026-11-30')
    const { user } = renderApp({ route: '/presupuestos' })

    expect(await screen.findByRole('heading', { name: 'Todo dentro del presupuesto', level: 1 })).toBeInTheDocument()
    expect(
      screen.getByText('25 nov – 24 dic · gastado $ 2.600.000 de $ 4.900.000 · faltan 24 días'),
    ).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: '53 % del presupuesto' })).toBeInTheDocument()

    const food = group('Alimentación')
    expect(within(food).getByRole('meter', { name: 'Gastado en Mercado' })).toHaveAttribute(
      'aria-valuetext',
      `$${NBSP}300.000 de $${NBSP}1.000.000; ritmo de hoy $${NBSP}200.000`,
    )
    const housing = group('Vivienda')
    expect(within(housing).getAllByText('fijo')).toHaveLength(2)
    expect(within(housing).getByRole('meter', { name: 'Gastado en Arriendo' })).toHaveAttribute(
      'aria-valuetext',
      `$${NBSP}2.000.000 de $${NBSP}2.000.000`,
    )

    await user.click(screen.getByRole('button', { name: 'Quincena' }))
    expect(screen.getByRole('meter', { name: 'Quincena 25 nov – 9 dic' })).toHaveAttribute(
      'aria-valuetext',
      `$${NBSP}2.600.000 de $${NBSP}4.200.000 planeados`,
    )
    expect(screen.getByRole('meter', { name: 'Quincena 10 dic – 24 dic' })).toHaveAttribute(
      'aria-valuetext',
      `$${NBSP}0 de $${NBSP}700.000 planeados`,
    )
  })

  it('edits amounts, fixed or variable and rollover in place', async () => {
    seedPaceRecipe()
    today('2026-11-30')
    let body: BudgetLineBody[] | undefined
    server.use(
      http.put(apiUrl('/v1/budgets/2026-11-25/lines'), async ({ request }) => {
        body = ((await request.json()) as { lines: BudgetLineBody[] }).lines
        return HttpResponse.json({ starts_on: '2026-11-25', ends_on: '2026-12-24', is_saved: true, inherited_from: null, lines: body })
      }),
    )
    const { user } = renderApp({ route: '/presupuestos' })
    await user.click(await screen.findByRole('button', { name: 'Editar montos' }))

    const restaurants = screen.getByLabelText('Monto de Restaurantes')
    await user.clear(restaurants)
    await user.type(restaurants, '450.000')
    await user.click(within(screen.getByRole('group', { name: 'Tipo de Servicios públicos' })).getByRole('button', { name: 'Variable' }))
    await user.click(screen.getByLabelText('Arrastre de Mercado'))
    await user.clear(screen.getByLabelText('Monto de Vehículo'))
    await user.click(screen.getByRole('button', { name: 'Guardar montos' }))

    expect(await screen.findByText('Presupuesto actualizado')).toBeInTheDocument()
    expect(body).toEqual([
      { category_id: 21, amount: '2000000', behavior: 'fixed', rollover: false },
      { category_id: 22, amount: '300000', behavior: 'variable', rollover: false },
      { category_id: 31, amount: '1000000', behavior: 'variable', rollover: true },
      { category_id: 32, amount: '450000', behavior: 'variable', rollover: false },
    ])
    expect(screen.queryByLabelText('Monto de Restaurantes')).not.toBeInTheDocument()
  })

  it('adds a line and keeps the group rule, showing the API’s message', async () => {
    seedPaceRecipe()
    today('2026-11-30')
    const { user } = renderApp({ route: '/presupuestos' })
    await user.click(await screen.findByRole('button', { name: 'Editar montos' }))

    const picker = screen.getByLabelText('Agregar línea')
    expect(within(picker).getByRole('option', { name: /Todo el grupo Alimentación/ })).toBeDisabled()
    await user.selectOptions(picker, 'Taxi y transporte público')
    await user.type(screen.getByLabelText('Monto de Taxi y transporte público'), '80k')

    server.use(
      http.put(apiUrl('/v1/budgets/2026-11-25/lines'), () =>
        HttpResponse.json(
          {
            error: {
              code: 'validation_error',
              message: 'A group has either a group line or lines for its categories in a period, never both',
            },
          },
          { status: 422 },
        ),
      ),
    )
    await user.click(screen.getByRole('button', { name: 'Guardar montos' }))
    expect(
      await screen.findByText('Un grupo lleva una línea para todo el grupo o líneas por categoría, nunca ambas.'),
    ).toBeInTheDocument()
    // The edit stays open with what was typed.
    expect(screen.getByLabelText('Monto de Taxi y transporte público')).toHaveValue('80k')
  })

  it('creates a budget from unbudgeted spending, with undo (recetario 4.7)', async () => {
    today('2026-11-28')
    db.budgetPeriods = [
      { starts_on: '2026-11-01', ends_on: '2026-11-30', lines: [{ category_id: 31, amount: '1000000', behavior: 'variable', rollover: false }] },
    ]
    db.transactions = [
      makeTransaction({
        id: 400,
        kind: 'expense',
        date: '2026-11-22',
        description: 'Regalo de cumpleaños',
        categoryId: 70,
        entries: [{ account_id: 4, currency: 'COP', amount: '-120000', amount_base: '-120000' }],
      }),
    ]
    let created: PutBudgetLineBody | undefined
    server.events.on('request:start', ({ request }) => {
      if (request.method === 'PUT' && request.url.endsWith('/lines/70')) {
        void request.clone().json().then((json) => (created = json as PutBudgetLineBody))
      }
    })
    const { user } = renderApp({ route: '/presupuestos' })

    const unbudgeted = (await screen.findByRole('heading', { name: 'Sin presupuestar' })).closest('section')!
    expect(within(unbudgeted).getByText('Regalos y donaciones')).toBeInTheDocument()
    expect(within(unbudgeted).getByText('$ 120.000', { selector: 'b' })).toBeInTheDocument()
    await user.click(within(unbudgeted).getByRole('button', { name: /Crear presupuesto de 150 mil/ }))

    expect(await screen.findByText('Presupuesto de 150 mil creado para Regalos y donaciones')).toBeInTheDocument()
    expect(created).toEqual({ amount: '150000', behavior: 'variable', rollover: false })
    expect(await screen.findByRole('meter', { name: 'Gastado en Todo el grupo' })).toBeInTheDocument()
    expect(within(unbudgeted).getByText('Todo tu gasto tiene presupuesto.')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Deshacer' }))
    expect(await within(unbudgeted).findByText('Regalos y donaciones')).toBeInTheDocument()
    expect(db.budgetPeriods[0]!.lines.map((line) => line.category_id)).toEqual([31])
  })

  it('shows the fund available next to a linked line (recetario 4.2)', async () => {
    seedFundRecipe()
    today('2026-11-24')
    renderApp({ route: '/presupuestos' })
    const food = await screen.findByRole('region', { name: 'Alimentación' })
    expect(within(food).getByRole('meter', { name: 'Gastado en Mercado' })).toHaveAttribute(
      'aria-valuetext',
      `$${NBSP}750.000 de $${NBSP}1.000.000; ritmo de hoy $${NBSP}800.000`,
    )
    expect(within(food).getByText('Fondo de mercado · disponible $ 250.000')).toBeInTheDocument()
  })

  it('inherits the last saved period and moves between periods', async () => {
    today('2026-11-28')
    db.budgetPeriods = [
      { starts_on: '2026-10-01', ends_on: '2026-10-31', lines: [{ category_id: 32, amount: '50000', behavior: 'variable', rollover: false }] },
    ]
    const { user } = renderApp({ route: '/presupuestos' })
    expect(await screen.findByText('Heredado de octubre. La primera edición lo guarda para este periodo.')).toBeInTheDocument()
    // 12.000 of coffee against 50.000.
    expect(screen.getByRole('meter', { name: 'Gastado en Restaurantes' })).toHaveAttribute('aria-valuenow', '24')
    expect(screen.getByRole('button', { name: 'Periodo siguiente' })).toBeDisabled()

    await user.click(screen.getByRole('button', { name: 'Periodo anterior' }))
    expect(await screen.findByText(/^Octubre · gastado/)).toBeInTheDocument()
    expect(screen.queryByText(/^Heredado/)).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Periodo siguiente' }))
    expect(await screen.findByText(/^Noviembre · gastado/)).toBeInTheDocument()
  })

  it('changes one line from its sheet', async () => {
    seedPaceRecipe()
    today('2026-11-30')
    const { user } = renderApp({ route: '/presupuestos' })
    await user.click(await screen.findByRole('button', { name: 'Mercado' }))
    const sheet = screen.getByRole('dialog', { name: 'Mercado' })
    expect(within(sheet).getByText('$ 700.000')).toBeInTheDocument()
    await user.click(within(sheet).getByRole('button', { name: 'Fijo' }))
    await user.click(within(sheet).getByRole('checkbox', { name: /Arrastrar/ }))
    await user.click(within(sheet).getByRole('button', { name: 'Guardar línea' }))

    expect(await screen.findByText('Línea Mercado actualizada')).toBeInTheDocument()
    expect(db.budgetPeriods[0]!.lines.find((line) => line.category_id === 31)).toEqual({
      category_id: 31,
      amount: '1000000',
      behavior: 'fixed',
      rollover: true,
    })
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  })
})

describe('budget settings', () => {
  it('changes the start day from Ajustes', async () => {
    const { user } = renderApp({ route: '/ajustes' })
    const panel = (await screen.findByRole('heading', { name: 'Presupuesto' })).closest('section')!
    const startDay = await within(panel).findByLabelText('Día de inicio')
    expect(within(panel).getByText(/Cada periodo es un mes calendario/)).toBeInTheDocument()
    await user.clear(startDay)
    await user.type(startDay, '25')
    expect(within(panel).getByText(/Cada periodo va del 25 al 24 del mes siguiente/)).toBeInTheDocument()
    await user.click(within(panel).getByRole('button', { name: 'Guardar' }))
    expect(await screen.findByText('Ajustes del presupuesto guardados')).toBeInTheDocument()
    expect(db.budgetSettings).toEqual({ start_day: 25, fixed_ramp_days: 10 })
  })
})
