import { describe, expect, it } from 'vitest'
import { buildCategoryIndex, selectableCategories } from '@/features/categories/model/categories'
import { seedAccounts } from '@/test/db'
import { makeAccount, makeCategoryTree, makeTransactions } from '@/test/fixtures'
import { defaultAccount, defaultTransferTarget, frequentCategories, rememberAccount } from './defaults'
import {
  buildSubmission,
  type Context,
  type Draft,
  draftFromTransaction,
  emptyLines,
  remainingLabel,
  restoreBody,
  splitRemaining,
  switchKind,
  toUpdateBody,
} from './draft'
import { accountForWord, parseQuickText } from './quick-text'

const tree = makeCategoryTree()
const accounts = [
  ...seedAccounts(),
  makeAccount({ id: 5, name: 'Tarjeta Master', type: 'credit_card', kind: 'liability' }),
  makeAccount({ id: 6, name: 'Ahorros', type: 'savings' }),
]
const ctx: Context = {
  accounts: new Map(accounts.map((account) => [account.id, account])),
  categories: buildCategoryIndex(tree),
}

const draft = (overrides: Partial<Draft> = {}): Draft => ({
  kind: 'expense',
  amount: '',
  categoryId: null,
  accountId: 4,
  toAccountId: null,
  toAmount: '',
  date: '2026-11-28',
  description: '',
  split: false,
  lines: emptyLines(),
  ...overrides,
})

describe('quick text', () => {
  it('reads amount, category and card from "45k almuerzo visa"', () => {
    const result = parseQuickText('45k almuerzo visa', accounts, tree)
    expect(result.amount).toBe('45k')
    expect(result.category?.name).toBe('Restaurantes')
    expect(result.accountId).toBe(4)
    expect(result.description).toBe('Almuerzo')
  })

  it('understands "mil", thousands separators and accents', () => {
    expect(parseQuickText('Café 12 mil', accounts, tree)).toMatchObject({
      amount: '12k',
      category: { name: 'Restaurantes' },
      description: 'Café',
    })
    expect(parseQuickText('1.250.000 salario', accounts, tree)).toMatchObject({
      amount: '1.250.000',
      category: { name: 'Salario', kind: 'income' },
    })
  })

  it('recognizes account aliases and names', () => {
    expect(accountForWord('master', accounts)?.id).toBe(5)
    expect(accountForWord('MC', accounts)?.id).toBe(5)
    expect(accountForWord('efectivo', accounts)?.id).toBe(2)
    expect(accountForWord('ahorros', accounts)?.id).toBe(6)
    expect(accountForWord('billetera', accounts)?.id).toBe(3)
    expect(accountForWord('tarjeta', accounts)).toBeUndefined()
  })

  it('reads dictated text like the API: filler words, "millón" and nómina', () => {
    expect(parseQuickText('45 mil almuerzo con la visa.', accounts, tree)).toMatchObject({
      amount: '45k',
      accountId: 4,
      category: { name: 'Restaurantes' },
      description: 'Almuerzo',
    })
    expect(parseQuickText('1 millón', accounts, tree).amount).toBe('1m')
    expect(parseQuickText('2.500.000 nómina', accounts, tree)).toMatchObject({
      category: { name: 'Salario', kind: 'income' },
    })
  })

  it('uses the account aliases first and keeps their digits out of the amount', () => {
    const withAliases = accounts.map((account) =>
      account.id === 1 ? { ...account, aliases: ['bdb', 'debito 1234'] } : account,
    )
    expect(parseQuickText('debito 1234 20k mercado', withAliases, tree)).toMatchObject({
      amount: '20k',
      accountId: 1,
      category: { name: 'Mercado' },
      description: 'Mercado',
    })
    expect(parseQuickText('15k bdb', withAliases, tree).accountId).toBe(1)
    expect(parseQuickText('15k banco a', accounts, tree).accountId).toBe(1)
  })

  it('falls back to the user category names', () => {
    expect(parseQuickText('30k vehículo', accounts, tree).category?.name).toBe('Vehículo')
  })

  it('reports what it could not find', () => {
    const result = parseQuickText('cosas varias', accounts, tree)
    expect(result.amount).toBeUndefined()
    expect(result.category).toBeUndefined()
    expect(result.description).toBe('Cosas varias')
  })
})

describe('defaults', () => {
  it('uses the last account of each kind and never puts income on a card', () => {
    expect(defaultAccount('income', accounts)).toBe(1)
    rememberAccount('expense', 5)
    expect(defaultAccount('expense', accounts)).toBe(5)
    rememberAccount('income', 4)
    expect(defaultAccount('income', accounts)).toBe(1)
  })

  it('picks another account in the same currency for transfers', () => {
    expect(defaultTransferTarget(1, accounts)).toBe(2)
    expect(defaultTransferTarget(3, accounts)).toBe(1)
  })

  it('ranks frequent categories from recent movements', () => {
    const top = frequentCategories(makeTransactions(), selectableCategories(tree, 'expense'), 4)
    expect(top.map((category) => category.name)).toEqual(['Restaurantes', 'Cuidado personal', 'Mercado', 'Suscripciones'])
  })
})

describe('draft', () => {
  it('switches kind like the prototype', () => {
    const defaults = { income: 1, transferTarget: () => 2 }
    const expense = draft({ categoryId: 32, split: true })
    expect(switchKind(expense, 'income', ctx, defaults)).toMatchObject({ categoryId: null, split: false, accountId: 1 })
    expect(switchKind(expense, 'refund', ctx, defaults)).toMatchObject({ categoryId: 32, accountId: 4 })
    expect(switchKind(draft({ accountId: 1 }), 'transfer', ctx, defaults)).toMatchObject({ toAccountId: 2 })
  })

  it('builds a simple expense with the category as default description', () => {
    expect(buildSubmission(draft({ amount: '45k', categoryId: 32 }), ctx)).toEqual({
      ok: true,
      submission: {
        type: 'single',
        body: {
          kind: 'expense',
          occurred_on: '2026-11-28',
          account_id: 4,
          category_id: 32,
          amount: '45000',
          description: 'Restaurantes',
        },
      },
    })
  })

  it('explains what is missing', () => {
    expect(buildSubmission(draft({ amount: '0', categoryId: 32 }), ctx)).toEqual({
      ok: false,
      error: 'Escribe un monto mayor que cero.',
    })
    expect(buildSubmission(draft({ amount: '45k' }), ctx)).toEqual({ ok: false, error: 'Elige una categoría.' })
    expect(buildSubmission(draft({ amount: '45k', categoryId: 32, accountId: null }), ctx)).toEqual({
      ok: false,
      error: 'Elige una cuenta.',
    })
  })

  it('builds a cross-currency transfer with both amounts', () => {
    const transfer = draft({ kind: 'transfer', accountId: 1, toAccountId: 3, amount: '2.025.000', toAmount: '500' })
    expect(buildSubmission(transfer, ctx)).toMatchObject({
      ok: true,
      submission: {
        body: {
          kind: 'transfer',
          from_account_id: 1,
          to_account_id: 3,
          amount: '2025000',
          to_amount: '500',
          description: 'Transferencia a Billetera USD',
        },
      },
    })
    expect(buildSubmission({ ...transfer, toAmount: '' }, ctx)).toEqual({ ok: false, error: 'Indica cuánto recibes en USD.' })
    expect(buildSubmission({ ...transfer, toAccountId: 1 }, ctx)).toEqual({ ok: false, error: 'Elige dos cuentas distintas.' })
  })

  it('checks that split lines add up to the total', () => {
    const split = draft({
      amount: '228.000',
      split: true,
      description: 'Supermercado',
      lines: [
        { amount: '182k', categoryId: 31 },
        { amount: '40k', categoryId: 52 },
      ],
    })
    expect(splitRemaining(split, ctx)).toBe(600_000n)
    expect(remainingLabel(600_000n, 'COP')).toBe('Por asignar: $\u00a06.000')
    expect(buildSubmission(split, ctx)).toEqual({
      ok: false,
      error: 'Las líneas suman $\u00a0222.000 y el total es $\u00a0228.000.',
    })

    const fixed = { ...split, lines: [split.lines[0]!, { amount: '46k', categoryId: 52 }] }
    expect(splitRemaining(fixed, ctx)).toBe(0n)
    expect(remainingLabel(0n, 'COP')).toBe('Todo asignado')
    const built = buildSubmission(fixed, ctx)
    expect(built.ok && built.submission.type === 'batch' && built.submission.bodies.map((b) => [b.category_id, b.amount])).toEqual([
      [31, '182000'],
      [52, '46000'],
    ])
  })

  it('rejects incomplete split lines', () => {
    const split = draft({ amount: '10k', split: true, lines: [{ amount: '10k', categoryId: 31 }, { amount: '', categoryId: null }] })
    expect(buildSubmission(split, ctx)).toEqual({ ok: false, error: 'Una compra dividida necesita al menos dos líneas.' })
    const missing = { ...split, lines: [{ amount: '5k', categoryId: 31 }, { amount: '5k', categoryId: null }] }
    expect(buildSubmission(missing, ctx)).toEqual({ ok: false, error: 'Cada línea necesita monto y categoría.' })
  })

  it('round-trips a stored transfer through edit, update and restore', () => {
    const stored = makeTransactions().find((t) => t.id === 6)!
    const edit = draftFromTransaction(stored)
    expect(edit).toMatchObject({ kind: 'transfer', accountId: 1, toAccountId: 3, amount: '2.025.000', toAmount: '500,00' })
    const built = buildSubmission(edit, ctx)
    expect(built.ok && toUpdateBody(built.submission)).toEqual({
      occurred_on: '2026-11-18',
      description: 'Compra de dólares',
      from_account_id: 1,
      to_account_id: 3,
      amount: '2025000',
      to_amount: '500',
    })
    expect(restoreBody(stored)).toEqual({
      occurred_on: '2026-11-18',
      description: 'Compra de dólares',
      from_account_id: 1,
      to_account_id: 3,
      amount: '2025000',
      to_amount: '500',
    })
  })
})
