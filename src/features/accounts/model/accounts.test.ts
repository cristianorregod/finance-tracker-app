import { describe, expect, it } from 'vitest'
import { makeAccount } from '@/test/fixtures'
import { accountFormFrom, toCreateAccountBody, toUpdateAccountBody, validateAccountForm, emptyAccountForm } from './account-form'
import { accountMeta, groupAccounts } from './accounts'
import { cardDebt, cardUsage, nextMonthlyDate, upcomingCardPayments } from './cards'
import { convertWithRate, rateOn, rateToMinor } from './rates'

const visa = makeAccount({
  id: 5,
  name: 'Tarjeta Visa',
  type: 'credit_card',
  kind: 'liability',
  credit_limit: '8000000',
  statement_day: 20,
  payment_due_day: 5,
  balance: '-1850000',
  balance_base: '-1850000',
  available_credit: '6150000',
})

describe('accounts', () => {
  it('groups pesos, funds, foreign currency and cards', () => {
    const usd = makeAccount({ id: 2, name: 'Billetera USD', currency: 'USD', type: 'investment' })
    const fund = makeAccount({ id: 3, name: 'Fondo Viaje', type: 'fund', institution: 'Banco A' })
    const usdFund = makeAccount({ id: 4, name: 'Fondo USD', type: 'fund', currency: 'USD', sort_order: 1 })
    const groups = groupAccounts([visa, usdFund, usd, fund, makeAccount()])
    expect(groups.local.map((a) => a.name)).toEqual(['Banco A'])
    expect(groups.funds.map((a) => a.name)).toEqual(['Fondo Viaje', 'Fondo USD'])
    expect(groups.foreign.map((a) => a.name)).toEqual(['Billetera USD'])
    expect(groups.cards.map((a) => a.name)).toEqual(['Tarjeta Visa'])
    expect(accountMeta(usd)).toBe('Inversión · USD')
    expect(accountMeta(fund)).toBe('Fondo · Banco A')
  })
})

describe('cards', () => {
  it('measures debt and usage', () => {
    expect(cardDebt(visa)).toBe(185_000_000n)
    expect(cardUsage(visa)).toBeCloseTo(0.23125)
    expect(cardDebt(makeAccount({ type: 'credit_card', balance: '1000' }))).toBe(0n)
  })

  it('finds the next payment day, clamping short months', () => {
    expect(nextMonthlyDate('2026-11-28', 5)).toBe('2026-12-05')
    expect(nextMonthlyDate('2026-11-05', 5)).toBe('2026-11-05')
    expect(nextMonthlyDate('2026-11-28', 30)).toBe('2026-11-30')
    expect(nextMonthlyDate('2027-01-31', 31)).toBe('2027-01-31')
    expect(nextMonthlyDate('2027-02-01', 31)).toBe('2027-02-28')
    expect(nextMonthlyDate('2026-12-20', 10)).toBe('2027-01-10')
  })

  it('lists upcoming payments for cards with debt, soonest first', () => {
    const master = makeAccount({
      id: 6,
      name: 'Tarjeta Master',
      type: 'credit_card',
      payment_due_day: 30,
      balance: '-420000',
    })
    const paidOff = makeAccount({ id: 7, name: 'Sin deuda', type: 'credit_card', payment_due_day: 1, balance: '0' })
    const payments = upcomingCardPayments([visa, master, paidOff, makeAccount()], '2026-11-28')
    expect(payments.map((p) => [p.account.name, p.dueOn, p.amount])).toEqual([
      ['Tarjeta Master', '2026-11-30', 42_000_000n],
      ['Tarjeta Visa', '2026-12-05', 185_000_000n],
    ])
  })
})

describe('rates', () => {
  const rates = [
    { currency: 'USD', date: '2026-11-27', rate: '4050', source: 'manual' as const },
    { currency: 'USD', date: '2026-11-18', rate: '4065.5', source: 'trm' as const },
  ]

  it('uses the rate of the day or the latest before it', () => {
    expect(rateOn(rates, '2026-11-28')?.rate).toBe('4050')
    expect(rateOn(rates, '2026-11-20')?.rate).toBe('4065.5')
    expect(rateOn(rates, '2026-11-01')).toBeUndefined()
  })

  it('converts exactly', () => {
    expect(rateToMinor(rates[1]!)).toBe(406_550n)
    expect(convertWithRate(1299n, rates[0]!)).toBe(5_260_950n)
    expect(convertWithRate(1299n, rates[1]!)).toBe(5_281_085n)
  })
})

describe('account form', () => {
  it('sends card debt as a negative opening balance', () => {
    const values = {
      ...emptyAccountForm('#e6261f'),
      name: ' Tarjeta Visa ',
      type: 'credit_card' as const,
      creditLimit: '8.000.000',
      statementDay: '20',
      paymentDueDay: '5',
      openingBalance: '1.850.000',
    }
    expect(validateAccountForm(values, true)).toEqual({})
    expect(toCreateAccountBody(values)).toEqual({
      name: 'Tarjeta Visa',
      type: 'credit_card',
      currency: 'COP',
      institution: null,
      color: '#e6261f',
      include_in_net_worth: true,
      credit_limit: '8000000',
      statement_day: 20,
      payment_due_day: 5,
      aliases: [],
      opening_balance: '-1850000',
    })
  })

  it('normalizes and validates aliases', () => {
    const values = { ...emptyAccountForm('#000'), name: 'Tarjeta Visa', aliases: ' VISA, Débito-1234 ,, visa ' }
    expect(validateAccountForm(values, true)).toEqual({})
    expect(toCreateAccountBody(values).aliases).toEqual(['visa', 'debito 1234'])
    expect(toUpdateAccountBody(values).aliases).toEqual(['visa', 'debito 1234'])
    expect(validateAccountForm({ ...values, aliases: '123' }, true)).toEqual({
      aliases: 'Un alias de solo números necesita al menos 4 dígitos.',
    })
    expect(validateAccountForm({ ...values, aliases: 'x'.repeat(41) }, true).aliases).toBe(
      'Cada alias puede tener máximo 40 caracteres.',
    )
    expect(accountFormFrom({ ...visa, aliases: ['visa', 'bdb'] }, '#000').aliases).toBe('visa, bdb')
  })

  it('validates required fields and card days', () => {
    const values = { ...emptyAccountForm('#000'), type: 'credit_card' as const, statementDay: '40' }
    expect(validateAccountForm(values, true)).toEqual({
      name: 'Escribe un nombre.',
      statementDay: 'Un día entre 1 y 31.',
    })
  })

  it('clears card fields when an account stops being a card', () => {
    const values = { ...accountFormFrom(visa, '#000'), type: 'checking' as const }
    expect(toUpdateAccountBody(values)).toMatchObject({
      type: 'checking',
      credit_limit: null,
      statement_day: null,
      payment_due_day: null,
    })
  })

  it('prefills the form from an account', () => {
    expect(accountFormFrom(visa, '#000')).toMatchObject({ creditLimit: '8.000.000', statementDay: '20' })
  })
})
