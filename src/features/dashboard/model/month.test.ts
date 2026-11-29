import { describe, expect, it } from 'vitest'
import { makeTransactions } from '@/test/fixtures'
import { cumulativeSpending, monthlyFlows, monthWindow, spendingHeadline } from './month'

describe('month window', () => {
  it('compares with the same day of last month', () => {
    expect(monthWindow('2026-11-28')).toEqual({
      today: '2026-11-28',
      monthStart: '2026-11-01',
      day: 28,
      days: 30,
      previousStart: '2026-10-01',
      previousEnd: '2026-10-31',
      previousSameDay: '2026-10-28',
      previousDays: 31,
    })
  })

  it('clamps the comparison day to a shorter previous month', () => {
    expect(monthWindow('2026-03-31')).toMatchObject({ previousStart: '2026-02-01', previousSameDay: '2026-02-28' })
  })
})

describe('cumulative spending', () => {
  it('adds expenses and subtracts refunds per day, ignoring transfers and income', () => {
    const series = cumulativeSpending(makeTransactions(), '2026-11-01', 28)
    expect(series).toHaveLength(29)
    expect(series[16]).toBe(0n)
    // 17 nov: USD expense valued 52.611 − refund 80.000
    expect(series[17]).toBe(5_261_100n - 8_000_000n)
    // 22 nov: split purchase 228.000
    expect(series[22]).toBe(5_261_100n - 8_000_000n + 22_800_000n)
    expect(series[28]).toBe(5_261_100n - 8_000_000n + 22_800_000n + 1_200_000n)
  })
})

describe('headline', () => {
  it('compares with last month, rounded to thousands', () => {
    expect(spendingHeadline(250_000_000n, 218_040_000n)).toBe('Vas $\u00a0320.000 por encima del mes pasado')
    expect(spendingHeadline(200_000_000n, 250_000_000n)).toBe('Vas $\u00a0500.000 por debajo del mes pasado')
    expect(spendingHeadline(200_050_000n, 200_000_000n)).toBe('Vas igual que el mes pasado')
  })

  it('handles a first month without history', () => {
    expect(spendingHeadline(4_500_000n, 0n)).toBe('Llevas $\u00a045.000 gastados este mes')
    expect(spendingHeadline(0n, 0n)).toBe('Aún no hay gastos este mes')
  })

  it('reads the cash flow report', () => {
    expect(
      monthlyFlows({
        currency: 'COP',
        months: [{ month: '2026-11', income: '4200000', expenses: '1200000.50', net: '2999999.50' }],
        income: '4200000',
        expenses: '1200000.50',
        net: '2999999.50',
      }),
    ).toEqual([{ month: '2026-11', income: 420_000_000n, expenses: 120_000_050n, net: 299_999_950n }])
  })
})
