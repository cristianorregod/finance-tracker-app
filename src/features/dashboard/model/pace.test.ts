import { beforeEach, describe, expect, it } from 'vitest'
import { budgetStatus } from '@/test/budgets'
import { db } from '@/test/db'
import { makeTransaction } from '@/test/fixtures'
import { seedPaceRecipe } from '@/test/recipes'
import { budgetKpis, paceHeadline, paceSub, plannedSeries } from './pace'

const totals = (pace_diff: string, pace_status: 'over' | 'under' | 'on_pace') => ({
  totals: {
    budget: '0',
    fixed: '0',
    variable: '0',
    spent: '0',
    unbudgeted: '0',
    remaining: '0',
    planned_today: '0',
    pace_diff,
    pace_status,
  },
})

describe('pace headline', () => {
  it('rounds the difference with the plan to thousands', () => {
    expect(paceHeadline(totals('220000', 'over'))).toBe('Vas $ 220.000 por encima del ritmo')
    expect(paceHeadline(totals('-151499', 'under'))).toBe('Vas $ 151.000 por debajo del ritmo')
    expect(paceHeadline(totals('-999', 'on_pace'))).toBe('Vas justo al ritmo del presupuesto')
  })
})

describe('Inicio with a budget (recetario 4.1)', () => {
  beforeEach(seedPaceRecipe)

  it('describes the period and the fixed ramp', () => {
    const status = budgetStatus('2026-11-30')
    expect(paceHeadline(status)).toBe('Vas $ 220.000 por encima del ritmo')
    expect(paceSub(status, 10)).toBe('25 nov – 24 dic · día 6 de 30. El ritmo cuenta los gastos fijos en los primeros 10 días.')
    expect(paceSub(status, undefined)).toBe('25 nov – 24 dic · día 6 de 30.')
  })

  it('plans the whole period, fixed lines first', () => {
    const series = plannedSeries(budgetStatus('2026-11-30').planned_by_day)
    expect(series).toHaveLength(31)
    expect(series[6]).toBe(238_000_000n)
    expect(series[10]).toBe(350_000_000n + 46_666_666n)
    expect(series[30]).toBe(490_000_000n)
  })

  it('shows spent, available, unbudgeted and lines over', () => {
    db.transactions.push(
      makeTransaction({
        id: 220,
        kind: 'expense',
        date: '2026-11-29',
        description: 'Cena',
        categoryId: 32,
        entries: [{ account_id: 4, currency: 'COP', amount: '-450000', amount_base: '-450000' }],
      }),
      makeTransaction({
        id: 221,
        kind: 'expense',
        date: '2026-11-29',
        description: 'Regalo',
        categoryId: 70,
        entries: [{ account_id: 4, currency: 'COP', amount: '-120000', amount_base: '-120000' }],
      }),
    )
    expect(budgetKpis(budgetStatus('2026-11-30'))).toEqual([
      { label: 'Gastado', value: '3,17 M', note: 'de 4,9 M presupuestados' },
      { label: 'Disponible', value: '1,73 M', note: 'para 24 días', bad: false },
      { label: 'Sin presupuestar', value: '120 mil', note: '1 categoría' },
      { label: 'Excedidos', value: '1', note: 'Restaurantes', bad: true },
    ])
  })
})
