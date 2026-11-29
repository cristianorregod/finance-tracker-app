/**
 * Seeds that reproduce the design's recetario (docs/design/phase-5-planning.md, section 4)
 * on the in-memory db, with generic sample data.
 */
import type { UpcomingItem } from '@/shared/api/types'
import { db } from './db'
import { makeAccount, makeTransaction } from './fixtures'

const expense = (id: number, date: string, accountId: number, amount: string, categoryId: number, description: string) =>
  makeTransaction({
    id,
    kind: 'expense',
    date,
    description,
    categoryId,
    entries: [{ account_id: accountId, currency: 'COP', amount: `-${amount}`, amount_base: `-${amount}` }],
  })

/**
 * 4.1 — Monthly budget from payday: start day 25 (25 nov – 24 dic, D = 30), seen on 30 nov
 * (day 6) after paying rent and utilities and buying 300.000 of groceries.
 */
export function seedPaceRecipe(): void {
  db.today = '2026-11-30'
  db.budgetSettings = { start_day: 25, fixed_ramp_days: 10 }
  db.budgetPeriods = [
    {
      starts_on: '2026-11-25',
      ends_on: '2026-12-24',
      lines: [
        { category_id: 21, amount: '2000000', behavior: 'fixed', rollover: false },
        { category_id: 22, amount: '300000', behavior: 'fixed', rollover: false },
        { category_id: 81, amount: '1200000', behavior: 'fixed', rollover: false },
        { category_id: 31, amount: '1000000', behavior: 'variable', rollover: false },
        { category_id: 32, amount: '400000', behavior: 'variable', rollover: false },
      ],
    },
  ]
  db.transactions = [
    expense(201, '2026-11-25', 1, '2000000', 21, 'Arriendo'),
    expense(202, '2026-11-26', 1, '300000', 22, 'Servicios'),
    expense(203, '2026-11-28', 4, '300000', 31, 'Mercado'),
  ]
}

/** The fund account of recetario 4.2. */
export const FUND_ID = 5

/**
 * 4.2 — "Fondo de mercado" linked to Alimentación › Mercado, seen at step 4 (24 nov): three
 * card purchases (300.000, 250.000 and 200.000 after the 20 nov statement) against one
 * contribution of 1.000.000.
 */
export function seedFundRecipe(): void {
  db.today = '2026-11-24'
  const visa = db.accounts.find((account) => account.id === 4)!
  Object.assign(visa, { balance: '-750000', balance_base: '-750000', available_credit: '7250000' })
  db.cardStatements = [
    {
      ...db.cardStatements[0]!,
      balance: '-750000',
      statement_balance: '-550000',
      amount_due: '550000',
      current_cycle: '200000',
    },
  ]
  db.accounts.push(
    makeAccount({ id: FUND_ID, name: 'Fondo de mercado', type: 'fund', balance: '1000000', balance_base: '1000000', color: '#00a05a' }),
  )
  db.budgetPeriods = [
    {
      starts_on: '2026-11-01',
      ends_on: '2026-11-30',
      lines: [{ category_id: 31, amount: '1000000', behavior: 'variable', rollover: false }],
    },
  ]
  db.transactions = [
    makeTransaction({
      id: 301,
      kind: 'transfer',
      date: '2026-11-01',
      description: 'Aporte al fondo',
      entries: [
        { account_id: 1, currency: 'COP', amount: '-1000000', amount_base: '-1000000' },
        { account_id: FUND_ID, currency: 'COP', amount: '1000000', amount_base: '1000000' },
      ],
    }),
    expense(302, '2026-11-03', 4, '300000', 31, 'Mercado'),
    expense(303, '2026-11-17', 4, '250000', 31, 'Mercado'),
    expense(304, '2026-11-24', 4, '200000', 31, 'Mercado'),
  ]
  db.funds = [
    {
      account_id: FUND_ID,
      name: 'Fondo de mercado',
      currency: 'COP',
      balance: '1000000',
      has_links: true,
      categories: [{ category_id: 31, name: 'Mercado', parent_id: 30, starts_on: '2026-11-01', ends_on: null }],
      available: '250000',
      payable: '750000',
      overpaid: false,
      cards: [{ account_id: 4, name: 'Tarjeta Visa', statement_on: '2026-11-20', statement_payable: '550000', payable: '750000' }],
      this_period: { available_at_start: '0', contributions: '1000000', spending: '750000', available: '250000' },
    },
  ]
}

/** The savings account of recetario 4.4. */
export const SAVINGS_ID = 7

/** 4.4 — "Ahorro hijo" with 3.500.000 on 29 nov 2026 and a goal of 10.000.000 by 31 dic 2027. */
export function seedGoalRecipe({ withGoal = true }: { withGoal?: boolean } = {}): void {
  db.today = '2026-11-29'
  db.accounts.push(
    makeAccount({ id: SAVINGS_ID, name: 'Ahorro hijo', type: 'savings', balance: '3500000', balance_base: '3500000', color: '#00a05a' }),
  )
  if (withGoal) {
    db.goals = [
      { id: 50, name: 'Ahorro hijo', account_id: SAVINGS_ID, target_amount: '10000000', target_date: '2027-12-31', is_archived: false },
    ]
  }
}

const income = (id: number, date: string, amount: string) =>
  makeTransaction({
    id,
    kind: 'income',
    date,
    description: 'Salario',
    categoryId: 11,
    entries: [{ account_id: 1, currency: 'COP', amount, amount_base: amount }],
  })

/**
 * 4.5 — "Crédito vehículo": 60 installments of 1.200.000 from 5 sep 2024 (Créditos › Vehículo,
 * paid from Banco A), seen on 29 nov 2026 with November's installment recorded. Income of
 * 5.000.000 a month in the three months before puts the installments at 24 %.
 */
export function seedLoanRecipe({ registered = true }: { registered?: boolean } = {}): void {
  db.today = '2026-11-29'
  db.loans = [
    {
      id: 70,
      name: 'Crédito vehículo',
      installment_amount: '1200000',
      installments_total: 60,
      first_due_on: '2024-09-05',
      category_id: 81,
      account_id: 1,
      is_archived: false,
      recurrence_id: null,
    },
  ]
  db.transactions = [
    income(501, '2026-08-14', '5000000'),
    income(502, '2026-09-14', '5000000'),
    income(503, '2026-10-14', '5000000'),
    ...(registered ? [expense(504, '2026-11-05', 1, '1200000', 81, 'Cuota crédito vehículo')] : []),
  ]
}

/** The Visa payment of the 20 nov statement, as GET /v1/reports/upcoming lists it. */
export const visaPayment = {
  type: 'card_payment' as const,
  due_on: '2026-12-05',
  overdue: false,
  name: 'Tarjeta Visa',
  amount: '1610000',
  currency: 'COP',
  is_estimate: true,
  account_id: 4,
  statement_on: '2026-11-20',
}

/**
 * Próximos pagos on 30 nov: an overdue rent, the fortnightly salary already registered with
 * Siri (recetario 4.6, step 3: a match), the car loan's installment (4.5), the Visa statement
 * and an estimated utility bill.
 */
export function seedUpcomingRecipe(): void {
  db.today = '2026-11-30'
  db.transactions.push(
    makeTransaction({
      id: 701,
      kind: 'income',
      date: '2026-11-30',
      description: 'Salario',
      categoryId: 11,
      entries: [{ account_id: 1, currency: 'COP', amount: '2500000', amount_base: '2500000' }],
    }),
  )
  const recurrence = (
    recurrenceId: number,
    fields: Pick<UpcomingItem, 'due_on' | 'name' | 'amount'> & Partial<UpcomingItem>,
  ): UpcomingItem => ({
    type: 'recurrence',
    overdue: false,
    currency: 'COP',
    is_estimate: false,
    account_id: 1,
    recurrence_id: recurrenceId,
    kind: 'expense',
    to_account_id: null,
    loan_id: null,
    installment: null,
    match: null,
    ...fields,
  })
  db.upcoming = [
    recurrence(91, { due_on: '2026-11-25', overdue: true, name: 'Arriendo', amount: '2000000', category_id: 21 }),
    recurrence(90, {
      due_on: '2026-11-30',
      name: 'Salario',
      amount: '2500000',
      kind: 'income',
      category_id: 11,
      match: { transaction_id: 701, occurred_on: '2026-11-30', amount: '2500000', description: 'Salario' },
    }),
    recurrence(92, {
      due_on: '2026-12-05',
      name: 'Crédito vehículo',
      amount: '1200000',
      category_id: 81,
      loan_id: 70,
      installment: { number: 28, total: 60 },
    }),
    visaPayment,
    recurrence(93, { due_on: '2026-12-10', name: 'Servicios', amount: '180000', is_estimate: true, category_id: 22 }),
  ]
}
