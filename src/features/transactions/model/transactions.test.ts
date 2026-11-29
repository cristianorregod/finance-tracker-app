import { describe, expect, it } from 'vitest'
import { buildCategoryIndex } from '@/features/categories/model/categories'
import { makeCategoryTree, makeTransactions } from '@/test/fixtures'
import { seedAccounts } from '@/test/db'
import { EMPTY_FILTERS, filtersFromParams, filtersToParams, hasFilters, toApiQuery } from './filters'
import { groupByDay, mergeGroups, spendingOf } from './grouping'
import { describeItem, type Lookups } from './present'

const lookups: Lookups = {
  accounts: new Map(seedAccounts().map((account) => [account.id, account])),
  categories: buildCategoryIndex(makeCategoryTree()),
}

describe('filters', () => {
  it('round-trips through readable URL params', () => {
    const filters = { q: 'café', accountId: 4, categoryId: 30, kind: 'refund' as const, from: '2026-11-01', to: '2026-11-30' }
    const params = filtersToParams(filters)
    expect(params.toString()).toBe('q=caf%C3%A9&cuenta=4&categoria=30&tipo=devolucion&desde=2026-11-01&hasta=2026-11-30')
    expect(filtersFromParams(params)).toEqual(filters)
  })

  it('ignores malformed params', () => {
    expect(filtersFromParams(new URLSearchParams('cuenta=abc&tipo=otro&desde=2026-02-30'))).toEqual(EMPTY_FILTERS)
    expect(hasFilters(EMPTY_FILTERS)).toBe(false)
  })

  it('builds the API query, swapping an inverted date range', () => {
    expect(toApiQuery({ ...EMPTY_FILTERS, q: '  ', from: '2026-11-30', to: '2026-11-01' })).toEqual({
      q: undefined,
      account_id: undefined,
      category_id: undefined,
      kind: undefined,
      from: '2026-11-01',
      to: '2026-11-30',
    })
  })
})

describe('grouping', () => {
  it('merges split purchases into one item, keeping list order', () => {
    const items = mergeGroups(makeTransactions())
    expect(items.map((item) => item.members.map((t) => t.id))).toEqual([[9], [7, 8], [6], [5], [4], [3], [2]])
  })

  it('groups by day with net spending (refunds subtract, transfers do not count)', () => {
    const days = groupByDay(mergeGroups(makeTransactions()))
    expect(days.map((day) => [day.date, day.spending])).toEqual([
      ['2026-11-28', 1_200_000n],
      ['2026-11-22', 22_800_000n],
      ['2026-11-18', 0n],
      ['2026-11-17', 5_261_100n - 8_000_000n],
      ['2026-11-14', 0n],
      ['2026-11-01', 0n],
    ])
  })

  it('values USD spending with its base amount', () => {
    const usd = makeTransactions().find((t) => t.id === 5)!
    expect(spendingOf(usd)).toBe(5_261_100n)
  })
})

describe('presentation', () => {
  const items = mergeGroups(makeTransactions())
  const view = (id: number) => describeItem(items.find((item) => item.members.some((t) => t.id === id))!, lookups)

  it('describes a split purchase', () => {
    expect(view(7)).toMatchObject({
      title: 'Supermercado',
      meta: 'Compra dividida · Mercado + Cuidado personal',
      station: { variant: 'split', color: '#ffb400', color2: '#d6006f' },
      amount: { minor: 22_800_000n, currency: 'COP', sign: 'minus' },
    })
  })

  it('describes a cross-currency transfer with both amounts', () => {
    expect(view(6)).toMatchObject({
      meta: 'Banco A → Billetera USD',
      station: { variant: 'transfer' },
      amount: { minor: 202_500_000n, currency: 'COP', sign: 'none', tone: 'muted', secondary: { minor: 50_000n, currency: 'USD' } },
    })
  })

  it('shows the peso value of a USD expense and signs refunds and income', () => {
    expect(view(5)).toMatchObject({
      meta: 'Suscripciones · Billetera USD',
      amount: { minor: 1299n, currency: 'USD', sign: 'minus', secondary: { minor: 5_261_100n, approx: true } },
    })
    expect(view(4).amount).toMatchObject({ sign: 'plus', tone: 'pos' })
    expect(view(3).meta).toBe('Salario · Banco A')
    expect(view(2)).toMatchObject({ meta: 'Ajuste · Banco A', amount: { sign: 'auto', minor: 150_000_000n } })
  })
})
