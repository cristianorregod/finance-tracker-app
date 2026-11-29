import { describe, expect, it } from 'vitest'
import {
  formatAmountInput,
  formatMoney,
  formatShort,
  formatSigned,
  impliedRate,
  parseAmount,
  parseAmountToDecimal,
  rateFromEntry,
  sumMinor,
  toDecimalString,
  toMinor,
} from './money'

const NBSP = '\u00a0'

describe('toMinor / toDecimalString', () => {
  it.each([
    ['45000', 'COP', 4_500_000n],
    ['12.50', 'USD', 1250n],
    ['12.5', 'USD', 1250n],
    ['-1850000', 'COP', -185_000_000n],
    ['0.01', 'USD', 1n],
    ['3.420', 'USD', 342n],
  ])('parses %s %s', (decimal, currency, minor) => {
    expect(toMinor(decimal, currency)).toBe(minor)
  })

  it('rejects malformed or over-precise amounts', () => {
    expect(() => toMinor('1,5', 'COP')).toThrow()
    expect(() => toMinor('abc', 'COP')).toThrow()
    expect(() => toMinor('1.005', 'USD')).toThrow()
  })

  it.each([
    [4_500_000n, 'COP', '45000'],
    [1250n, 'USD', '12.50'],
    [1205n, 'USD', '12.05'],
    [-185_000_000n, 'COP', '-1850000'],
    [5n, 'USD', '0.05'],
  ])('formats %s %s as the API expects', (minor, currency, decimal) => {
    expect(toDecimalString(minor, currency)).toBe(decimal)
  })

  it('round-trips without floating point drift', () => {
    const values = ['0.10', '0.20', '0.30'].map((v) => toMinor(v, 'USD'))
    expect(toDecimalString(sumMinor(values), 'USD')).toBe('0.60')
  })
})

describe('formatMoney', () => {
  it('formats COP in whole pesos with a non-breaking space', () => {
    expect(formatMoney(125_000_000n, 'COP')).toBe(`$${NBSP}1.250.000`)
    expect(formatMoney(450_000n, 'COP')).toBe(`$${NBSP}4.500`)
  })

  it('rounds COP cents half away from zero and shows the absolute value', () => {
    expect(formatMoney(150n, 'COP')).toBe(`$${NBSP}2`)
    expect(formatMoney(-149n, 'COP')).toBe(`$${NBSP}1`)
  })

  it('formats USD with cents', () => {
    expect(formatMoney(1299n, 'USD')).toBe(`US$${NBSP}12,99`)
    expect(formatMoney(245_000n, 'USD')).toBe(`US$${NBSP}2.450,00`)
  })

  it('adds a typographic minus for negative amounts', () => {
    expect(formatSigned(-185_000_000n, 'COP')).toBe(`−$${NBSP}1.850.000`)
    expect(formatSigned(1299n, 'USD')).toBe(`US$${NBSP}12,99`)
  })
})

describe('formatShort', () => {
  it.each([
    [125_000_000n, '1,25 M'],
    [1_284_000_000n, '12,8 M'],
    [4_500_000n, '45 mil'],
    [85_000n, '850'],
    [-4_500_000n, '−45 mil'],
  ])('formats %s as %s', (minor, text) => {
    expect(formatShort(minor)).toBe(text)
  })
})

describe('formatAmountInput', () => {
  it('produces text that parseAmount reads back', () => {
    expect(formatAmountInput(185_000_000n, 'COP')).toBe('1.850.000')
    expect(formatAmountInput(1299n, 'USD')).toBe('12,99')
    expect(parseAmount(formatAmountInput(185_000_000n, 'COP'), 'COP')).toBe(185_000_000n)
    expect(parseAmount(formatAmountInput(123_456n, 'USD'), 'USD')).toBe(123_456n)
  })
})

describe('parseAmount', () => {
  it.each([
    ['45k', 'COP', '45000'],
    ['45 mil', 'COP', '45000'],
    ['1,5k', 'COP', '1500'],
    ['2m', 'COP', '2000000'],
    ['2,5 millones', 'COP', '2500000'],
    ['1.250.000', 'COP', '1250000'],
    ['1.250.000,50', 'COP', '1250001'],
    ['$ 80.000', 'COP', '80000'],
    [`$${NBSP}80.000`, 'COP', '80000'],
    ['36000', 'COP', '36000'],
    ['12,99', 'USD', '12.99'],
    ['12.99', 'USD', '12.99'],
    ['US$ 12,99', 'USD', '12.99'],
    ['1.250', 'USD', '1250'],
    ['3,425', 'USD', '3.43'],
    ['12,994', 'COP', '13'],
    ['.5', 'USD', '0.50'],
  ])('reads %s (%s) as %s', (input, currency, decimal) => {
    expect(parseAmountToDecimal(input, currency)).toBe(decimal)
  })

  it.each(['', '   ', 'abc', 'k', '12abc', '1.2.3,4,5', '.', null, undefined])(
    'returns null for %s',
    (input) => {
      expect(parseAmount(input, 'COP')).toBeNull()
    },
  )

  it('rejects absurdly long numbers', () => {
    expect(parseAmount('9'.repeat(30), 'COP')).toBeNull()
  })
})

describe('rates', () => {
  it('derives the implied rate of a COP → USD transfer', () => {
    const cop = toMinor('2025000', 'COP')
    const usd = toMinor('500', 'USD')
    expect(impliedRate(cop, 'COP', usd, 'USD')).toBe(405_000n)
    expect(impliedRate(usd, 'USD', cop, 'COP')).toBe(405_000n)
  })

  it('has no implied rate for same-currency or empty legs', () => {
    expect(impliedRate(100n, 'COP', 100n, 'COP')).toBeNull()
    expect(impliedRate(0n, 'COP', 100n, 'USD')).toBeNull()
  })

  it('derives the rate an entry was valued with', () => {
    expect(rateFromEntry(-1299n, 'USD', -5_260_950n)).toBe(405_000n)
    expect(rateFromEntry(0n, 'USD', 0n)).toBeNull()
  })
})
