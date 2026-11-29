import { beforeEach, describe, expect, it } from 'vitest'
import { budgetStatus } from '@/test/budgets'
import { db } from '@/test/db'
import { makeCategoryTree, makeTransaction } from '@/test/fixtures'
import { seedFundRecipe, seedPaceRecipe } from '@/test/recipes'
import {
  budgetSub,
  budgetTitle,
  fundText,
  halfViews,
  lineGroups,
  overText,
  paceRatio,
  plannedRatio,
  spendingByGroup,
  spentPercent,
  suggestionLabel,
} from './budget'
import { inheritedLabel, nextPeriodOn, periodLabel, previousPeriodOn } from './period'

const tree = makeCategoryTree()

describe('budget status texts (recetario 4.1)', () => {
  beforeEach(seedPaceRecipe)

  it('reads the period, the totals and the pace', () => {
    const status = budgetStatus('2026-11-30')
    expect(status.totals).toMatchObject({ budget: '4900000', fixed: '3500000', variable: '1400000', spent: '2600000' })
    // planned(6) = 3.500.000 × 6 ÷ 10 + 1.400.000 × 6 ÷ 30
    expect(status.totals.planned_today).toBe('2380000')
    expect(status.totals.pace_diff).toBe('220000')
    expect(budgetTitle(status)).toBe('Todo dentro del presupuesto')
    expect(budgetSub(status, '2026-11-30')).toBe('25 nov – 24 dic · gastado $ 2.600.000 de $ 4.900.000 · faltan 24 días')
    expect(spentPercent(status)).toBe(53)
    expect(plannedRatio(status)).toBeCloseTo(2_380_000 / 4_900_000)
  })

  it('marks today on variable lines only', () => {
    const lines = budgetStatus('2026-11-30').lines
    const mercado = lines.find((line) => line.category_id === 31)!
    expect(mercado.pace_today).toBe('200000')
    expect(paceRatio(mercado)).toBeCloseTo(0.2)
    expect(paceRatio(lines.find((line) => line.category_id === 21)!)).toBeNull()
  })

  it('groups lines by category group in the tree order', () => {
    const groups = lineGroups(budgetStatus('2026-11-30').lines, tree)
    expect(groups.map((group) => [group.name, group.lines.map((line) => line.name)])).toEqual([
      ['Vivienda', ['Arriendo', 'Servicios públicos']],
      ['Alimentación', ['Mercado', 'Restaurantes']],
      ['Créditos', ['Vehículo']],
    ])
    expect(groups[0]).toMatchObject({ color: '#0a5cff', spent: 230_000_000n, limit: 230_000_000n })
  })

  it('splits the period in fortnights', () => {
    const halves = halfViews(budgetStatus('2026-11-30').halves, '2026-11-30')
    expect(halves).toEqual([
      { label: '25 nov – 9 dic', planned: 420_000_000n, spent: 260_000_000n, over: false, current: true },
      { label: '10 dic – 24 dic', planned: 70_000_000n, spent: 0n, over: false, current: false },
    ])
  })

  it('adds unbudgeted spending to the stacked bar', () => {
    db.transactions.push(
      makeTransaction({
        id: 210,
        kind: 'expense',
        date: '2026-11-29',
        description: 'Regalo',
        categoryId: 70,
        entries: [{ account_id: 4, currency: 'COP', amount: '-120000', amount_base: '-120000' }],
      }),
    )
    const status = budgetStatus('2026-11-30')
    expect(status.unbudgeted.categories).toEqual([
      { category_id: 70, name: 'Regalos y donaciones', parent_id: null, spent: '120000', suggested_amount: '150000' },
    ])
    expect(suggestionLabel(status.unbudgeted.categories[0]!)).toBe('Crear presupuesto de 150 mil')
    expect(budgetTitle(status)).toBe('Todo dentro del presupuesto')
    expect(spendingByGroup(status, tree).map((segment) => [segment.name, segment.spent])).toEqual([
      ['Vivienda', 230_000_000n],
      ['Alimentación', 30_000_000n],
      ['Regalos y donaciones', 12_000_000n],
    ])
  })
})

describe('budget title', () => {
  beforeEach(seedPaceRecipe)

  it('counts the lines over, or the total over when unbudgeted spending pushes it past the budget', () => {
    const big = (id: number, categoryId: number, amount: string) =>
      makeTransaction({
        id,
        kind: 'expense',
        date: '2026-11-29',
        description: 'Gasto',
        categoryId,
        entries: [{ account_id: 4, currency: 'COP', amount: `-${amount}`, amount_base: `-${amount}` }],
      })
    db.transactions.push(big(230, 70, '2500000'))
    expect(budgetTitle(budgetStatus('2026-11-30'))).toBe('Vas $\u00a0200.000 por encima del presupuesto')
    db.transactions.push(big(231, 32, '500000'))
    expect(budgetTitle(budgetStatus('2026-11-30'))).toBe('1 presupuesto excedido')
  })
})

describe('line texts', () => {
  it('describes an overspent line', () => {
    expect(overText({ over_by: '50000', over_percent: 13 })).toBe('Excedido en $ 50.000 · 13 %')
    expect(overText({ over_by: null, over_percent: null })).toBeNull()
  })

  it('shows the fund next to a linked line (recetario 4.2, step 4)', () => {
    seedFundRecipe()
    const mercado = budgetStatus('2026-11-24').lines[0]!
    expect(mercado).toMatchObject({ spent: '750000', limit: '1000000' })
    expect(fundText(mercado)).toBe('Fondo de mercado · disponible $ 250.000')
    expect(fundText({ fund: { account_id: 5, name: 'Fondo de mercado', available: '-50000' } })).toBe(
      'Fondo de mercado · disponible −$ 50.000',
    )
  })
})

describe('periods', () => {
  it('labels calendar months and other periods', () => {
    expect(periodLabel('2026-11-01', '2026-11-30')).toBe('Noviembre')
    expect(periodLabel('2026-11-25', '2026-12-24')).toBe('25 nov – 24 dic')
    expect(inheritedLabel('2026-10-01')).toBe('Heredado de octubre')
    expect(inheritedLabel('2026-10-25')).toBe('Heredado del periodo del 25 oct')
  })

  it('moves to the previous and next period', () => {
    const period = (starts_on: string, ends_on: string) => ({
      period: { starts_on, ends_on, days: 30, day: 30, is_saved: true, inherited_from: null },
    })
    expect(previousPeriodOn(period('2026-11-25', '2026-12-24'))).toBe('2026-11-24')
    // The current period has no next one.
    expect(nextPeriodOn(period('2026-11-25', '2026-12-24'), '2026-11-30')).toBeUndefined()
    // The next period contains today: back to the default view.
    expect(nextPeriodOn(period('2026-10-25', '2026-11-24'), '2026-11-30')).toBeNull()
    expect(nextPeriodOn(period('2026-09-01', '2026-09-30'), '2026-11-30')).toBe('2026-10-31')
  })
})
