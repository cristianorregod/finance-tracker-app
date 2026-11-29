import { http, HttpResponse } from 'msw'
import type {
  Account,
  CategorizedTransactionBody,
  CreateAccountBody,
  Entry,
  NetWorth,
  Transaction,
  TransferBody,
  UpdateAccountBody,
  UpdateTransactionBody,
} from '@/shared/api/types'
import { BASE_CURRENCY, toDecimalString, toMinor } from '@/shared/lib/money'
import { apiUrl } from './api'
import { db, nextId } from './db'
import { makeAccount, makeTransaction, sampleUser, tokenPair } from './fixtures'

const unauthorized = () =>
  HttpResponse.json({ error: { code: 'authentication_failed', message: 'Not authenticated' } }, { status: 401 })

export const notFound = (message = 'Not found') =>
  HttpResponse.json({ error: { code: 'not_found', message } }, { status: 404 })

export const authHandlers = [
  http.post(apiUrl('/v1/auth/login'), async ({ request }) => {
    const body = (await request.json()) as { email: string; password: string }
    if (body.email === sampleUser.email && body.password === 'correct-horse') {
      return HttpResponse.json(tokenPair(1))
    }
    return HttpResponse.json(
      { error: { code: 'authentication_failed', message: 'Invalid email or password' } },
      { status: 401 },
    )
  }),
  http.post(apiUrl('/v1/auth/refresh'), async ({ request }) => {
    const body = (await request.json()) as { refresh_token: string }
    return body.refresh_token.startsWith('refresh-') ? HttpResponse.json(tokenPair(2)) : unauthorized()
  }),
  http.post(apiUrl('/v1/auth/logout'), () => new HttpResponse(null, { status: 204 })),
  http.get(apiUrl('/v1/me'), ({ request }) =>
    request.headers.get('Authorization')?.startsWith('Bearer ') ? HttpResponse.json(sampleUser) : unauthorized(),
  ),
]

function findAccount(id: unknown): Account | undefined {
  return db.accounts.find((account) => account.id === Number(id))
}

function netWorth(): NetWorth {
  let assets = 0n
  let liabilities = 0n
  const lines = db.accounts
    .filter((account) => account.include_in_net_worth)
    .map((account) => {
      const base = toMinor(account.balance_base ?? '0', BASE_CURRENCY)
      if (account.kind === 'liability') liabilities += base
      else assets += base
      return {
        account_id: account.id,
        name: account.name,
        type: account.type,
        kind: account.kind,
        is_archived: account.is_archived,
        currency: account.currency,
        balance: account.balance,
        balance_base: account.balance_base ?? '0',
      }
    })
  return {
    currency: BASE_CURRENCY,
    assets: toDecimalString(assets),
    liabilities: toDecimalString(liabilities),
    net_worth: toDecimalString(assets + liabilities),
    accounts: lines,
  }
}

export const accountHandlers = [
  http.get(apiUrl('/v1/accounts'), ({ request }) => {
    const includeArchived = new URL(request.url).searchParams.get('include_archived') === 'true'
    return HttpResponse.json(db.accounts.filter((account) => includeArchived || !account.is_archived))
  }),
  http.get(apiUrl('/v1/accounts/:id'), ({ params }) => {
    const account = findAccount(params.id)
    return account ? HttpResponse.json(account) : notFound('Account not found')
  }),
  http.post(apiUrl('/v1/accounts'), async ({ request }) => {
    const body = (await request.json()) as CreateAccountBody
    const balance = body.opening_balance ?? '0'
    const account = makeAccount({
      id: nextId(),
      name: body.name,
      type: body.type,
      currency: body.currency,
      kind: body.type === 'credit_card' ? 'liability' : 'asset',
      include_in_net_worth: body.include_in_net_worth ?? true,
      institution: body.institution ?? null,
      color: body.color ?? null,
      credit_limit: body.credit_limit ?? null,
      statement_day: body.statement_day ?? null,
      payment_due_day: body.payment_due_day ?? null,
      balance,
      balance_base: body.currency === BASE_CURRENCY ? balance : null,
    })
    db.accounts.push(account)
    return HttpResponse.json(account, { status: 201 })
  }),
  http.patch(apiUrl('/v1/accounts/:id'), async ({ params, request }) => {
    const account = findAccount(params.id)
    if (!account) return notFound('Account not found')
    const body = (await request.json()) as UpdateAccountBody
    for (const [key, value] of Object.entries(body)) {
      if (value !== undefined) Object.assign(account, { [key]: value })
    }
    return HttpResponse.json(account)
  }),
  http.post(apiUrl('/v1/accounts/:id/:action'), ({ params }) => {
    const account = findAccount(params.id)
    if (!account) return notFound('Account not found')
    account.is_archived = params.action === 'archive'
    return HttpResponse.json(account)
  }),
  http.get(apiUrl('/v1/net-worth'), () => HttpResponse.json(netWorth())),
  http.get(apiUrl('/v1/exchange-rates'), () => HttpResponse.json(db.rates)),
]

function categoryIds(id: number): number[] {
  const group = db.categories.find((g) => g.id === id)
  return group ? [group.id, ...group.children.map((child) => child.id)] : [id]
}

function sorted(transactions: Transaction[]): Transaction[] {
  return [...transactions].sort((a, b) => b.occurred_on.localeCompare(a.occurred_on) || b.id - a.id)
}

type TransactionBody = CategorizedTransactionBody | TransferBody

function entriesFor(body: TransactionBody): Entry[] {
  const currencyOf = (id: number) => findAccount(id)?.currency ?? BASE_CURRENCY
  const base = (accountId: number, amount: string) =>
    currencyOf(accountId) === BASE_CURRENCY ? amount : toDecimalString(toMinor(amount, 'USD') * 40n, BASE_CURRENCY)
  if (body.kind === 'transfer') {
    const toAmount = body.to_amount ?? body.amount
    const out = `-${body.amount}`
    return [
      { account_id: body.from_account_id, currency: currencyOf(body.from_account_id), amount: out, amount_base: base(body.from_account_id, out) },
      { account_id: body.to_account_id, currency: currencyOf(body.to_account_id), amount: toAmount, amount_base: base(body.to_account_id, toAmount) },
    ]
  }
  const signed = body.kind === 'expense' ? `-${body.amount}` : body.amount
  return [{ account_id: body.account_id, currency: currencyOf(body.account_id), amount: signed, amount_base: base(body.account_id, signed) }]
}

function createTransaction(body: TransactionBody, groupId: string | null = null): Transaction {
  const transaction = makeTransaction({
    id: nextId(),
    kind: body.kind,
    date: body.occurred_on ?? '2026-11-28',
    description: body.description,
    payee: body.payee ?? null,
    categoryId: body.kind === 'transfer' ? null : body.category_id,
    groupId,
    entries: entriesFor(body),
  })
  db.transactions.push(transaction)
  return transaction
}

export const ledgerHandlers = [
  http.get(apiUrl('/v1/categories'), () => HttpResponse.json(db.categories)),
  http.get(apiUrl('/v1/transactions'), ({ request }) => {
    const query = new URL(request.url).searchParams
    const q = query.get('q')?.toLowerCase()
    const accountId = Number(query.get('account_id')) || null
    const categoryId = Number(query.get('category_id')) || null
    const kind = query.get('kind')
    const from = query.get('from')
    const to = query.get('to')
    const groupId = query.get('group_id')
    const limit = Number(query.get('limit') ?? 50)
    const offset = Number(query.get('cursor') ?? 0)
    const matches = sorted(db.transactions).filter(
      (t) =>
        (!q || [t.description, t.payee, t.notes].some((text) => text?.toLowerCase().includes(q))) &&
        (!accountId || t.entries.some((e) => e.account_id === accountId)) &&
        (!categoryId || (t.category_id !== null && categoryIds(categoryId).includes(t.category_id))) &&
        (!kind || t.kind === kind) &&
        (!from || t.occurred_on >= from) &&
        (!to || t.occurred_on <= to) &&
        (!groupId || t.group_id === groupId),
    )
    const items = matches.slice(offset, offset + limit)
    const next = offset + limit < matches.length ? String(offset + limit) : null
    return HttpResponse.json({ items, next_cursor: next })
  }),
  http.get(apiUrl('/v1/transactions/:id'), ({ params }) => {
    const transaction = db.transactions.find((t) => t.id === Number(params.id))
    return transaction ? HttpResponse.json(transaction) : notFound('Transaction not found')
  }),
  http.post(apiUrl('/v1/transactions'), async ({ request }) => {
    const body = (await request.json()) as TransactionBody
    return HttpResponse.json(createTransaction(body), { status: 201 })
  }),
  http.post(apiUrl('/v1/transactions/batch'), async ({ request }) => {
    const body = (await request.json()) as { transactions: TransactionBody[] }
    const groupId = `g-${nextId()}`
    const created = body.transactions.map((item) => createTransaction(item, groupId))
    return HttpResponse.json({ group_id: groupId, transactions: created }, { status: 201 })
  }),
  http.patch(apiUrl('/v1/transactions/:id'), async ({ params, request }) => {
    const transaction = db.transactions.find((t) => t.id === Number(params.id))
    if (!transaction) return notFound('Transaction not found')
    const body = (await request.json()) as UpdateTransactionBody
    if (body.description) transaction.description = body.description
    if (body.occurred_on) transaction.occurred_on = body.occurred_on
    if (body.category_id) transaction.category_id = body.category_id
    return HttpResponse.json(transaction)
  }),
  http.delete(apiUrl('/v1/transactions/:id'), ({ params, request }) => {
    const transaction = db.transactions.find((t) => t.id === Number(params.id))
    if (!transaction) return notFound('Transaction not found')
    const group = new URL(request.url).searchParams.get('delete_group') === 'true' ? transaction.group_id : null
    db.transactions = db.transactions.filter((t) => (group ? t.group_id !== group : t.id !== transaction.id))
    return new HttpResponse(null, { status: 204 })
  }),
]

export const handlers = [...authHandlers, ...accountHandlers, ...ledgerHandlers]
