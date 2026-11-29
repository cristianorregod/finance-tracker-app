/**
 * In-memory state behind the MSW handlers. Reset before every test; tests can seed it
 * directly. Balances are stored as given (the real API computes them).
 */
import type { Account, ApiKey, CategoryGroup, ExchangeRate, Transaction } from '@/shared/api/types'
import { makeAccount, makeApiKey, makeCategoryTree, makeTransactions } from './fixtures'

export interface MockDb {
  accounts: Account[]
  categories: CategoryGroup[]
  transactions: Transaction[]
  rates: ExchangeRate[]
  apiKeys: ApiKey[]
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
    accounts: seedAccounts(),
    categories: makeCategoryTree(),
    transactions: makeTransactions(),
    rates: [
      { currency: 'USD', date: '2026-11-27', rate: '4050', source: 'manual' },
      { currency: 'USD', date: '2026-11-01', rate: '4120', source: 'trm' },
    ],
    apiKeys: [makeApiKey()],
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
