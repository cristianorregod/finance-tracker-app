import { screen, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { db } from '@/test/db'
import { renderApp } from '@/test/render'
import { seedFundRecipe, seedPaceRecipe } from '@/test/recipes'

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
})
