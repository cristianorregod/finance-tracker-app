import { describe, expect, it } from 'vitest'
import { makeAccount } from '@/test/fixtures'
import {
  describeDifference,
  displayedBalance,
  parseRealBalance,
  reconciliationDifference,
  toReconciliationBody,
} from './reconcile'

const fund = makeAccount({ id: 7, name: 'Fondo Viaje', type: 'fund', balance: '320000' })
const card = makeAccount({ id: 8, name: 'Tarjeta Visa', type: 'credit_card', kind: 'liability', balance: '-1850000' })
const usd = makeAccount({ id: 9, name: 'Billetera USD', type: 'investment', currency: 'USD', balance: '100.50' })

describe('reconcile', () => {
  it('reads the real balance, and a card debt as a negative balance', () => {
    expect(parseRealBalance('335.500', fund)).toBe(33_550_000n)
    expect(parseRealBalance('  1,8 m ', card)).toBe(-180_000_000n)
    expect(parseRealBalance('-20.000', fund)).toBe(-2_000_000n)
    // A negative debt is money in favour on the card.
    expect(parseRealBalance('−5.000', card)).toBe(500_000n)
    expect(parseRealBalance('12,99', usd)).toBe(1_299n)
    expect(parseRealBalance('doce', fund)).toBeNull()
    expect(parseRealBalance('', fund)).toBeNull()
  })

  it('computes the difference against the balance from the API', () => {
    expect(reconciliationDifference(fund, 33_550_000n)).toBe(1_550_000n)
    expect(reconciliationDifference(fund, 32_000_000n)).toBe(0n)
    // Real debt 1.800.000 against 1.850.000 in the app: the debt goes down by 50.000.
    expect(reconciliationDifference(card, -180_000_000n)).toBe(5_000_000n)
    expect(displayedBalance(card)).toBe(185_000_000n)
    expect(displayedBalance(fund)).toBe(32_000_000n)
  })

  it('explains the difference in words', () => {
    expect(describeDifference(fund, 0n)).toBe('El saldo ya cuadra: no hace falta un ajuste.')
    expect(describeDifference(fund, 1_550_000n)).toBe('El saldo sube $ 15.500.')
    expect(describeDifference(fund, -1_550_000n)).toBe('El saldo baja $ 15.500.')
    expect(describeDifference(card, 5_000_000n)).toBe('La deuda baja $ 50.000.')
    expect(describeDifference(card, -5_000_000n)).toBe('La deuda sube $ 50.000.')
  })

  it('builds a dated adjustment in the account currency', () => {
    expect(toReconciliationBody(fund, -1_550_000n, '2026-11-29')).toEqual({
      kind: 'adjustment',
      account_id: 7,
      amount: '-15500',
      description: 'Ajuste de conciliación',
      occurred_on: '2026-11-29',
    })
    expect(toReconciliationBody(usd, 125n, '2026-11-29').amount).toBe('1.25')
  })
})
