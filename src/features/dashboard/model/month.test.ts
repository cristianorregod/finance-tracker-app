import { describe, expect, it } from 'vitest'
import { cumulativeFromDaily, monthlyFlows, monthWindow, spendingHeadline } from './month'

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
  it('reads the running total of the daily-spending report', () => {
    expect(
      cumulativeFromDaily([
        { date: '2026-11-01', amount: '0', cumulative: '0' },
        { date: '2026-11-02', amount: '45000', cumulative: '45000' },
        { date: '2026-11-03', amount: '-80000.50', cumulative: '-35000.50' },
      ]),
    ).toEqual([0n, 0n, 4_500_000n, -3_500_050n])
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
