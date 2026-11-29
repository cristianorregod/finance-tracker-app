/**
 * In-memory state behind the MSW handlers. Reset before every test; tests can seed it
 * directly. Balances are stored as given (the real API computes them).
 */
import type {
  Account,
  ApiKey,
  BudgetLine,
  BudgetSettings,
  CardStatement,
  CategoryGroup,
  ExchangeRate,
  FundReportItem,
  Recurrence,
  Transaction,
  UpcomingItem,
} from '@/shared/api/types'
import { makeAccount, makeApiKey, makeCategoryTree, makeTransactions } from './fixtures'
import type { StoredGoal } from './goals'
import type { StoredLoan } from './loans'

/** A budget period with lines of its own (periods without a row inherit). */
export interface SavedPeriod {
  starts_on: string
  ends_on: string
  lines: BudgetLine[]
}

export interface MockDb {
  /** The API's "today" for reports (the client's comes from the fake clock). */
  today: string
  accounts: Account[]
  categories: CategoryGroup[]
  transactions: Transaction[]
  rates: ExchangeRate[]
  apiKeys: ApiKey[]
  budgetSettings: BudgetSettings
  budgetPeriods: SavedPeriod[]
  /** Rows of GET /v1/reports/funds (seeded by tests; the API computes them). */
  funds: FundReportItem[]
  /** Rows of GET /v1/reports/card-statements (seeded; the API computes them). */
  cardStatements: CardStatement[]
  goals: StoredGoal[]
  loans: StoredLoan[]
  recurrences: Recurrence[]
  /** Pending items of GET /v1/reports/upcoming before resolving occurrences (seeded). */
  upcoming: UpcomingItem[]
  /** Resolved occurrences: only these are stored, as in the API. */
  occurrences: { recurrence_id: number; due_on: string; status: 'confirmed' | 'skipped'; transaction_id: number | null }[]
  nextId: number
}

export function seedAccounts(): Account[] {
  return [
    makeAccount({ id: 1, name: 'Banco A', balance: '4250000', balance_base: '4250000', color: '#0a5cff' }),
    makeAccount({ id: 2, name: 'Efectivo', type: 'cash', balance: '150000', balance_base: '150000' }),
    makeAccount({
      id: 3,
      name: 'Billetera USD',
      type: 'investment',
      currency: 'USD',
      balance: '1200.50',
      balance_base: '4862025',
      color: '#00a3e0',
    }),
    makeAccount({
      id: 4,
      name: 'Tarjeta Visa',
      type: 'credit_card',
      kind: 'liability',
      credit_limit: '8000000',
      statement_day: 20,
      payment_due_day: 5,
      balance: '-1850000',
      balance_base: '-1850000',
      available_credit: '6150000',
      color: '#e6261f',
    }),
  ]
}

function freshDb(): MockDb {
  return {
    today: '2026-11-28',
    accounts: seedAccounts(),
    categories: makeCategoryTree(),
    transactions: makeTransactions(),
    rates: [
      { currency: 'USD', date: '2026-11-27', rate: '4050', source: 'manual' },
      { currency: 'USD', date: '2026-11-01', rate: '4120', source: 'trm' },
    ],
    apiKeys: [makeApiKey()],
    budgetSettings: { start_day: 1, fixed_ramp_days: 10 },
    budgetPeriods: [],
    funds: [],
    // Visa: 1.610.000 at the 20 nov cut; 240.000 bought after it (the balance is −1.850.000).
    cardStatements: [
      {
        account_id: 4,
        name: 'Tarjeta Visa',
        currency: 'COP',
        statement_day: 20,
        payment_due_day: 5,
        balance: '-1850000',
        statement_on: '2026-11-20',
        statement_balance: '-1610000',
        payments_since_statement: '0',
        amount_due: '1610000',
        due_on: '2026-12-05',
        current_cycle: '240000',
        is_estimate: true,
      },
    ],
    goals: [],
    loans: [],
    recurrences: [],
    upcoming: [],
    occurrences: [],
    nextId: 100,
  }
}

export let db: MockDb = freshDb()

export function resetDb(): void {
  db = freshDb()
}

export function nextId(): number {
  db.nextId += 1
  return db.nextId
}
