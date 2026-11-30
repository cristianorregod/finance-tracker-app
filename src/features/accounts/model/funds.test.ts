import { describe, expect, it } from 'vitest'
import type { CardStatement, FundReportItem } from '@/shared/api/types'
import { makeAccount, makeCategoryTree } from '@/test/fixtures'
import { cardPaymentAmount, statementView } from './cards'
import {
  coveredNames,
  fundFigures,
  linkChoices,
  overpaidText,
  showsPayable,
  statementPayables,
  statementPayableText,
} from './funds'

/** "Fondo de mercado" at step 4 of recetario 4.2. */
const fund: FundReportItem = {
  account_id: 5,
  name: 'Fondo de mercado',
  currency: 'COP',
  balance: '1000000',
  has_links: true,
  categories: [
    { category_id: 31, name: 'Mercado', parent_id: 30, starts_on: '2026-11-01', ends_on: null },
    { category_id: 33, name: 'Domicilios', parent_id: 30, starts_on: '2026-10-01', ends_on: '2026-10-31' },
  ],
  available: '250000',
  payable: '750000',
  overpaid: false,
  cards: [{ account_id: 4, name: 'Tarjeta Visa', statement_on: '2026-11-20', statement_payable: '550000', payable: '750000' }],
  this_period: null,
}

describe('funds', () => {
  it('reads available and payable (recetario 4.2, step 4)', () => {
    expect(fundFigures(fund)).toEqual({ available: 25_000_000n, payable: 75_000_000n, overpaid: false })
    expect(coveredNames(fund)).toBe('Mercado')
    const [visa] = statementPayables(fund)
    expect(visa).toMatchObject({ amount: 55_000_000n, label: 'Extracto del 20 nov' })
    expect(statementPayableText(visa!)).toBe('Tarjeta Visa · por pagar del extracto $ 550.000')
  })

  it('hides a zero payable unless the fund overpaid', () => {
    expect(showsPayable(fundFigures(fund)!)).toBe(true)
    expect(showsPayable(fundFigures({ ...fund, payable: '0' })!)).toBe(false)
    expect(showsPayable(fundFigures({ ...fund, payable: '0', overpaid: true })!)).toBe(true)
    expect(showsPayable(fundFigures({ ...fund, payable: '-50000', overpaid: true })!)).toBe(true)
  })

  it('shows only the balance of a fund without links', () => {
    expect(fundFigures({ ...fund, has_links: false, available: null, payable: null })).toBeNull()
  })

  it('warns when the fund paid the cards more than its spending', () => {
    const figures = fundFigures({ ...fund, payable: '-50000', overpaid: true })!
    expect(overpaidText(figures)).toBe(
      'El fondo pagó $ 50.000 de más a las tarjetas: revisa si un pago incluyó compras de otras categorías.',
    )
    expect(overpaidText(fundFigures(fund)!)).toBeNull()
  })

  it('covers a group or some of its categories, never both', () => {
    const tree = makeCategoryTree()
    const food = linkChoices(tree, new Set([31])).find((group) => group.name === 'Alimentación')!
    expect(food.options.map((option) => [option.label, option.disabledReason])).toEqual([
      ['Todo el grupo Alimentación', 'Ya cubre categorías del grupo'],
      ['Mercado', null],
      ['Restaurantes', null],
      ['Domicilios', null],
    ])
    const housing = linkChoices(tree, new Set([20])).find((group) => group.name === 'Vivienda')!
    expect(housing.options.map((option) => option.disabledReason)).toEqual([null, 'Ya cubre todo el grupo', 'Ya cubre todo el grupo'])
  })
})

const statement = (overrides: Partial<CardStatement> = {}): CardStatement => ({
  account_id: 4,
  name: 'Tarjeta Visa',
  currency: 'COP',
  statement_day: 20,
  payment_due_day: 5,
  balance: '-2000000',
  statement_on: '2026-11-20',
  statement_balance: '-1800000',
  payments_since_statement: '500000',
  amount_due: '1300000',
  due_on: '2026-12-05',
  current_cycle: '200000',
  is_estimate: true,
  ...overrides,
})

describe('card statements', () => {
  it('reads the estimated payment (design: cut 20, pay 5, 500.000 paid on the 25th)', () => {
    expect(statementView(statement())).toEqual({
      headline: 'Próximo pago $ 1.300.000 · 5 dic',
      estimated: true,
      cycle: 'Ciclo en curso $ 200.000 desde el corte del 20 nov',
    })
    expect(statementView(statement({ amount_due: '0', current_cycle: '0' }))).toEqual({
      headline: 'Extracto del 20 nov pagado',
      estimated: true,
      cycle: null,
    })
  })

  it('falls back to the current debt without statement days', () => {
    expect(
      statementView(statement({ statement_day: null, payment_due_day: null, statement_on: null, due_on: null, amount_due: '2000000' })),
    ).toEqual({ headline: 'Deuda actual $ 2.000.000', estimated: false, cycle: null })
  })

  it('prefills a payment from the fund share, the amount due or the debt', () => {
    const card = makeAccount({ id: 4, type: 'credit_card', balance: '-2000000' })
    const share = { account_id: 4, name: 'Tarjeta Visa', statement_on: '2026-11-20', statement_payable: '550000', payable: '750000' }
    expect(cardPaymentAmount(card, statement(), share)).toBe(55_000_000n)
    expect(cardPaymentAmount(card, statement(), { ...share, statement_payable: '0' })).toBe(130_000_000n)
    expect(cardPaymentAmount(card)).toBe(200_000_000n)
  })
})
