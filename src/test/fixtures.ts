import type {
  Account,
  ApiKey,
  CategoryGroup,
  CategoryKind,
  Entry,
  TokenPair,
  Transaction,
  TransactionKind,
  User,
} from '@/shared/api/types'

/** Generic sample data only: this repository is public. */
export const sampleUser: User = {
  id: 1,
  email: 'dev@example.com',
  name: 'Dev',
  role: 'ADMIN',
  timezone: 'America/Bogota',
  base_currency: 'COP',
}

export const tokenPair = (n = 1): TokenPair => ({
  access_token: `access-${n}`,
  refresh_token: `refresh-${n}`,
  token_type: 'bearer',
  expires_in: 900,
})

export function makeAccount(overrides: Partial<Account> = {}): Account {
  return {
    id: 1,
    name: 'Banco A',
    type: 'checking',
    kind: 'asset',
    currency: 'COP',
    institution: null,
    icon: null,
    color: null,
    include_in_net_worth: true,
    is_archived: false,
    sort_order: 0,
    credit_limit: null,
    statement_day: null,
    payment_due_day: null,
    balance: '0',
    balance_base: '0',
    available_credit: null,
    aliases: [],
    ...overrides,
  }
}

export function makeApiKey(overrides: Partial<ApiKey> = {}): ApiKey {
  return {
    id: 1,
    name: 'Atajos de iPhone',
    prefix: 'ftk_ab12cd34',
    scopes: ['transactions:write'],
    created_at: '2026-11-01T13:00:00Z',
    expires_at: null,
    last_used_at: '2026-11-28T13:14:00Z',
    ...overrides,
  }
}

type TreeSpec = [id: number, name: string, kind: CategoryKind, children: [number, string][]]

/** A subset of the API's default category tree, with stable ids. */
const TREE: TreeSpec[] = [
  [10, 'Ingresos', 'income', [[11, 'Salario'], [12, 'Honorarios'], [13, 'Rendimientos']]],
  [20, 'Vivienda', 'expense', [[21, 'Arriendo'], [22, 'Servicios públicos']]],
  [30, 'Alimentación', 'expense', [[31, 'Mercado'], [32, 'Restaurantes'], [33, 'Domicilios']]],
  [40, 'Transporte', 'expense', [[41, 'Combustible'], [42, 'Taxi y transporte público'], [43, 'Parqueaderos y peajes']]],
  [50, 'Personal', 'expense', [[51, 'Ropa'], [52, 'Cuidado personal'], [53, 'Gimnasio']]],
  [60, 'Entretenimiento', 'expense', [[61, 'Suscripciones'], [62, 'Salidas']]],
  [70, 'Regalos y donaciones', 'expense', []],
  [80, 'Créditos', 'expense', [[81, 'Vehículo'], [82, 'Libre inversión']]],
]

export function makeCategoryTree(): CategoryGroup[] {
  return TREE.map(([id, name, kind, children], index) => ({
    id,
    parent_id: null,
    name,
    kind,
    icon: null,
    color: null,
    sort_order: index,
    is_archived: false,
    children: children.map(([childId, childName], childIndex) => ({
      id: childId,
      parent_id: id,
      name: childName,
      kind,
      icon: null,
      color: null,
      sort_order: childIndex,
      is_archived: false,
    })),
  }))
}

const entry = (accountId: number, amount: string, amountBase = amount, currency = 'COP'): Entry => ({
  account_id: accountId,
  currency,
  amount,
  amount_base: amountBase,
})

interface MakeTransaction {
  id: number
  kind: TransactionKind
  date: string
  description: string
  entries: Entry[]
  categoryId?: number | null
  groupId?: string | null
  payee?: string | null
}

export function makeTransaction(spec: MakeTransaction): Transaction {
  return {
    id: spec.id,
    kind: spec.kind,
    occurred_on: spec.date,
    description: spec.description,
    payee: spec.payee ?? null,
    notes: null,
    category_id: spec.categoryId ?? null,
    group_id: spec.groupId ?? null,
    source: 'manual',
    source_ref: null,
    entries: spec.entries,
  }
}

/** Sample movements on the accounts of the mock db (1 Banco A, 3 Billetera USD, 4 Tarjeta Visa). */
export function makeTransactions(): Transaction[] {
  return [
    makeTransaction({ id: 9, kind: 'expense', date: '2026-11-28', description: 'Café', categoryId: 32, entries: [entry(4, '-12000')] }),
    makeTransaction({
      id: 8,
      kind: 'expense',
      date: '2026-11-22',
      description: 'Supermercado',
      payee: 'Supermercado',
      categoryId: 52,
      groupId: 'g-1',
      entries: [entry(4, '-46000')],
    }),
    makeTransaction({
      id: 7,
      kind: 'expense',
      date: '2026-11-22',
      description: 'Supermercado',
      payee: 'Supermercado',
      categoryId: 31,
      groupId: 'g-1',
      entries: [entry(4, '-182000')],
    }),
    makeTransaction({
      id: 6,
      kind: 'transfer',
      date: '2026-11-18',
      description: 'Compra de dólares',
      entries: [entry(1, '-2025000'), entry(3, '500', '2025000', 'USD')],
    }),
    makeTransaction({
      id: 5,
      kind: 'expense',
      date: '2026-11-17',
      description: 'Suscripción de software',
      categoryId: 61,
      entries: [entry(3, '-12.99', '-52611', 'USD')],
    }),
    makeTransaction({ id: 4, kind: 'refund', date: '2026-11-17', description: 'Devolución chaqueta', categoryId: 51, entries: [entry(4, '80000')] }),
    makeTransaction({ id: 3, kind: 'income', date: '2026-11-14', description: 'Salario primera quincena', categoryId: 11, entries: [entry(1, '4200000')] }),
    makeTransaction({ id: 2, kind: 'adjustment', date: '2026-11-01', description: 'Saldo inicial', entries: [entry(1, '1500000')] }),
  ]
}
