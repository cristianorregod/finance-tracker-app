import { http, HttpResponse } from 'msw'
import type {
  Account,
  BudgetLine,
  BudgetLineBody,
  BudgetSettings,
  CategorizedTransactionBody,
  ConfirmOccurrenceBody,
  CreateApiKeyBody,
  CreateAccountBody,
  CreateCategoryBody,
  CreateGoalBody,
  CreateLoanBody,
  CreateRecurrenceBody,
  Entry,
  NetWorth,
  PutBudgetLineBody,
  Recurrence,
  Transaction,
  TransferBody,
  UpdateAccountBody,
  UpdateCategoryBody,
  UpdateGoalBody,
  UpdateLoanBody,
  UpdateRecurrenceBody,
  UpdateTransactionBody,
} from '@/shared/api/types'
import { BASE_CURRENCY, toDecimalString, toMinor } from '@/shared/lib/money'
import { normalizeText } from '@/shared/lib/text'
import { apiUrl } from './api'
import { budgetFor, budgetStatus, categoryName, dailySpending, invalidLines, parentOf, periodOn, saveLines } from './budgets'
import { db, nextId } from './db'
import { computeGoal, goalList, type StoredGoal } from './goals'
import { computeLoan, loanList, type StoredLoan } from './loans'
import { makeAccount, makeApiKey, makeTransaction, sampleUser, tokenPair } from './fixtures'

const unauthorized = () =>
  HttpResponse.json({ error: { code: 'authentication_failed', message: 'Not authenticated' } }, { status: 401 })

export const notFound = (message = 'Not found') =>
  HttpResponse.json({ error: { code: 'not_found', message } }, { status: 404 })

export const invalid = (message: string) =>
  HttpResponse.json({ error: { code: 'validation_error', message } }, { status: 422 })

export const conflict = (message: string) =>
  HttpResponse.json({ error: { code: 'conflict', message } }, { status: 409 })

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

/** The API stores aliases as lowercase words without accents or punctuation. */
const normalizeAliases = (aliases: string[] | null | undefined) => [
  ...new Set((aliases ?? []).map((alias) => normalizeText(alias).replace(/[^0-9a-z]+/g, ' ').trim()).filter(Boolean)),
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
      aliases: normalizeAliases(body.aliases),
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
    if (body.aliases) account.aliases = normalizeAliases(body.aliases)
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
    // The occurrence a movement confirmed goes back to pending (cascade).
    db.occurrences = db.occurrences.filter((occurrence) => occurrence.transaction_id !== transaction.id)
    return new HttpResponse(null, { status: 204 })
  }),
]

function baseAmount(transaction: Transaction): bigint {
  const value = toMinor(transaction.entries[0]?.amount_base ?? '0', BASE_CURRENCY)
  return value < 0n ? -value : value
}

function inRange(transaction: Transaction, from: string | null, to: string | null): boolean {
  return (!from || transaction.occurred_on >= from) && (!to || transaction.occurred_on <= to)
}

export const reportHandlers = [
  http.get(apiUrl('/v1/reports/spending-by-category'), ({ request }) => {
    const query = new URL(request.url).searchParams
    const spent = new Map<number, bigint>()
    for (const t of db.transactions) {
      if (!inRange(t, query.get('from'), query.get('to')) || t.category_id === null) continue
      const sign = t.kind === 'expense' ? 1n : t.kind === 'refund' ? -1n : 0n
      spent.set(t.category_id, (spent.get(t.category_id) ?? 0n) + sign * baseAmount(t))
    }
    const groups = db.categories
      .map((group) => {
        const children = group.children
          .filter((child) => (spent.get(child.id) ?? 0n) !== 0n)
          .map((child) => ({ category_id: child.id, name: child.name, amount: toDecimalString(spent.get(child.id) ?? 0n) }))
        const total = (spent.get(group.id) ?? 0n) + children.reduce((sum, c) => sum + toMinor(c.amount, BASE_CURRENCY), 0n)
        return { category_id: group.id, name: group.name, amount: toDecimalString(total), categories: children, total }
      })
      .filter((group) => group.total !== 0n)
      .sort((a, b) => (b.total > a.total ? 1 : -1))
    const total = groups.reduce((sum, group) => sum + group.total, 0n)
    return HttpResponse.json({
      currency: BASE_CURRENCY,
      total: toDecimalString(total),
      groups: groups.map(({ total: _total, ...group }) => group),
    })
  }),
  http.get(apiUrl('/v1/reports/cash-flow'), ({ request }) => {
    const query = new URL(request.url).searchParams
    const from = query.get('from') ?? '2026-06-01'
    const to = query.get('to') ?? '2026-11-30'
    const months: string[] = []
    for (let [y, m] = [Number(from.slice(0, 4)), Number(from.slice(5, 7))]; `${y}-${String(m).padStart(2, '0')}` <= to.slice(0, 7); m === 12 ? ((y += 1), (m = 1)) : (m += 1)) {
      months.push(`${y}-${String(m).padStart(2, '0')}`)
    }
    const rows = months.map((month) => {
      let income = 0n
      let expenses = 0n
      for (const t of db.transactions) {
        if (!t.occurred_on.startsWith(month) || !inRange(t, from, to)) continue
        if (t.kind === 'income') income += baseAmount(t)
        if (t.kind === 'expense') expenses += baseAmount(t)
        if (t.kind === 'refund') expenses -= baseAmount(t)
      }
      return { month, income, expenses }
    })
    const sum = (key: 'income' | 'expenses') => rows.reduce((total, row) => total + row[key], 0n)
    return HttpResponse.json({
      currency: BASE_CURRENCY,
      months: rows.map((row) => ({
        month: row.month,
        income: toDecimalString(row.income),
        expenses: toDecimalString(row.expenses),
        net: toDecimalString(row.income - row.expenses),
      })),
      income: toDecimalString(sum('income')),
      expenses: toDecimalString(sum('expenses')),
      net: toDecimalString(sum('income') - sum('expenses')),
    })
  }),
]

function findCategory(id: unknown) {
  for (const group of db.categories) {
    if (group.id === Number(id)) return { category: group, group }
    const child = group.children.find((c) => c.id === Number(id))
    if (child) return { category: child, group }
  }
  return undefined
}

export const categoryHandlers = [
  http.post(apiUrl('/v1/categories'), async ({ request }) => {
    const body = (await request.json()) as CreateCategoryBody
    const base = { id: nextId(), name: body.name, icon: null, color: body.color ?? null, sort_order: 0, is_archived: false }
    if (body.parent_id) {
      const parent = db.categories.find((g) => g.id === body.parent_id)
      if (!parent) return notFound('Parent category not found')
      const child = { ...base, parent_id: parent.id, kind: parent.kind }
      parent.children.push(child)
      return HttpResponse.json(child, { status: 201 })
    }
    const group = { ...base, parent_id: null, kind: body.kind ?? 'expense', children: [] }
    db.categories.push(group)
    return HttpResponse.json(group, { status: 201 })
  }),
  http.patch(apiUrl('/v1/categories/:id'), async ({ params, request }) => {
    const found = findCategory(params.id)
    if (!found) return notFound('Category not found')
    const body = (await request.json()) as UpdateCategoryBody
    if (body.name) found.category.name = body.name
    if (body.color !== undefined) found.category.color = body.color ?? null
    return HttpResponse.json(found.category)
  }),
  http.post(apiUrl('/v1/categories/:id/merge'), async ({ params, request }) => {
    const found = findCategory(params.id)
    const { target_id } = (await request.json()) as { target_id: number }
    const target = findCategory(target_id)
    if (!found || !target) return notFound('Category not found')
    for (const t of db.transactions) if (t.category_id === found.category.id) t.category_id = target.category.id
    found.category.is_archived = true
    return HttpResponse.json(target.category)
  }),
  http.post(apiUrl('/v1/categories/:id/:action'), ({ params }) => {
    const found = findCategory(params.id)
    if (!found) return notFound('Category not found')
    const archived = params.action === 'archive'
    found.category.is_archived = archived
    if (found.category === found.group) found.group.children.forEach((child) => (child.is_archived = archived))
    return HttpResponse.json(found.category)
  }),
]

export const apiKeyHandlers = [
  http.get(apiUrl('/v1/api-keys'), () => HttpResponse.json(db.apiKeys)),
  http.post(apiUrl('/v1/api-keys'), async ({ request }) => {
    const body = (await request.json()) as CreateApiKeyBody
    const id = nextId()
    const apiKey = makeApiKey({
      id,
      name: body.name,
      prefix: `ftk_test${id}`,
      scopes: body.scopes,
      created_at: '2026-11-28T15:00:00Z',
      expires_at: body.expires_at ?? null,
      last_used_at: null,
    })
    db.apiKeys.unshift(apiKey)
    return HttpResponse.json({ ...apiKey, key: `${apiKey.prefix}_sample-secret-${id}` }, { status: 201 })
  }),
  http.delete(apiUrl('/v1/api-keys/:id'), ({ params }) => {
    const found = db.apiKeys.some((key) => key.id === Number(params.id))
    if (!found) return notFound('API key not found')
    db.apiKeys = db.apiKeys.filter((key) => key.id !== Number(params.id))
    return new HttpResponse(null, { status: 204 })
  }),
]

/** The period that starts on `startsOn`, or a 422 response when it is not a period start. */
function periodStarting(startsOn: string) {
  const period = periodOn(startsOn)
  return period.starts_on === startsOn ? period : null
}

const notPeriodStart = (startsOn: string) =>
  invalid(`${startsOn} is not the start of a budget period; the period containing it starts on ${periodOn(startsOn).starts_on}`)

export const budgetHandlers = [
  http.get(apiUrl('/v1/budget-settings'), () => HttpResponse.json(db.budgetSettings)),
  http.put(apiUrl('/v1/budget-settings'), async ({ request }) => {
    const body = (await request.json()) as BudgetSettings
    if (body.start_day < 1 || body.start_day > 28) return invalid('start_day must be between 1 and 28')
    if (body.fixed_ramp_days < 1 || body.fixed_ramp_days > 15) return invalid('fixed_ramp_days must be between 1 and 15')
    db.budgetSettings = { start_day: body.start_day, fixed_ramp_days: body.fixed_ramp_days }
    return HttpResponse.json(db.budgetSettings)
  }),
  http.put(apiUrl('/v1/budgets/:startsOn/lines'), async ({ params, request }) => {
    const startsOn = String(params.startsOn)
    const period = periodStarting(startsOn)
    if (!period) return notPeriodStart(startsOn)
    const body = (await request.json()) as { lines: BudgetLineBody[] }
    const lines: BudgetLine[] = body.lines.map((line) => ({
      category_id: line.category_id,
      amount: line.amount,
      behavior: line.behavior ?? 'variable',
      rollover: line.rollover ?? false,
    }))
    const problem = invalidLines(lines)
    return problem ? invalid(problem) : HttpResponse.json(saveLines(period, lines))
  }),
  http.put(apiUrl('/v1/budgets/:startsOn/lines/:categoryId'), async ({ params, request }) => {
    const startsOn = String(params.startsOn)
    const period = periodStarting(startsOn)
    if (!period) return notPeriodStart(startsOn)
    const categoryId = Number(params.categoryId)
    const body = (await request.json()) as PutBudgetLineBody
    const current = budgetFor(period).lines
    const existing = current.find((line) => line.category_id === categoryId)
    const line: BudgetLine = {
      category_id: categoryId,
      amount: body.amount,
      behavior: body.behavior ?? existing?.behavior ?? 'variable',
      rollover: body.rollover ?? existing?.rollover ?? false,
    }
    const lines = existing ? current.map((item) => (item === existing ? line : item)) : [...current, line]
    const problem = invalidLines(lines)
    return problem ? invalid(problem) : HttpResponse.json(saveLines(period, lines))
  }),
  http.delete(apiUrl('/v1/budgets/:startsOn/lines/:categoryId'), ({ params }) => {
    const startsOn = String(params.startsOn)
    const period = periodStarting(startsOn)
    if (!period) return notPeriodStart(startsOn)
    const current = budgetFor(period).lines
    const categoryId = Number(params.categoryId)
    if (!current.some((line) => line.category_id === categoryId)) return notFound('Budget line not found')
    saveLines(
      period,
      current.filter((line) => line.category_id !== categoryId),
    )
    return new HttpResponse(null, { status: 204 })
  }),
  http.get(apiUrl('/v1/reports/budget-status'), ({ request }) => {
    const on = new URL(request.url).searchParams.get('on') ?? db.today
    return HttpResponse.json(budgetStatus(on))
  }),
  http.get(apiUrl('/v1/reports/daily-spending'), ({ request }) => {
    const query = new URL(request.url).searchParams
    return HttpResponse.json(dailySpending(query.get('from') ?? db.today, query.get('to') ?? db.today))
  }),
]

/** Expense categories covered by a group or by one of its categories (the API's family check). */
function familyOf(categoryId: number): number[] {
  const group = db.categories.find((g) => g.id === categoryId)
  if (group) return [group.id, ...group.children.map((child) => child.id)]
  const parent = db.categories.find((g) => g.children.some((child) => child.id === categoryId))
  return parent ? [categoryId, parent.id] : [categoryId]
}

export const fundHandlers = [
  http.get(apiUrl('/v1/reports/funds'), () =>
    HttpResponse.json({ on: db.today, period: { starts_on: '2026-11-01', ends_on: '2026-11-30' }, funds: db.funds }),
  ),
  http.get(apiUrl('/v1/reports/card-statements'), () => HttpResponse.json({ on: db.today, cards: db.cardStatements })),
  http.get(apiUrl('/v1/accounts/:id/fund-categories'), ({ params }) => {
    const account = findAccount(params.id)
    if (!account) return notFound('Account not found')
    return HttpResponse.json(db.funds.find((fund) => fund.account_id === account.id)?.categories ?? [])
  }),
  http.put(apiUrl('/v1/accounts/:id/fund-categories'), async ({ params, request }) => {
    const account = findAccount(params.id)
    if (!account) return notFound('Account not found')
    if (account.type !== 'fund') return invalid('Only fund accounts can cover categories')
    const body = (await request.json()) as { category_ids: number[]; starts_on?: string | null }
    const ids = [...new Set(body.category_ids)]
    if (ids.some((id) => familyOf(id).some((other) => other !== id && ids.includes(other)))) {
      return invalid('Link either a group or its categories, not both')
    }
    for (const id of ids) {
      const taken = db.funds.find(
        (fund) =>
          fund.account_id !== account.id &&
          fund.categories.some((link) => link.ends_on === null && familyOf(id).includes(link.category_id)),
      )
      if (taken) return conflict(`'${categoryName(id)}' is already covered by another fund`)
    }
    let fund = db.funds.find((item) => item.account_id === account.id)
    if (!fund) {
      fund = {
        account_id: account.id,
        name: account.name,
        currency: account.currency,
        balance: account.balance,
        has_links: false,
        categories: [],
        available: null,
        payable: null,
        overpaid: false,
        cards: [],
        this_period: null,
      }
      db.funds.push(fund)
    }
    const kept = fund.categories.filter((link) => link.ends_on === null && ids.includes(link.category_id))
    const added = ids
      .filter((id) => !kept.some((link) => link.category_id === id))
      .map((id) => ({
        category_id: id,
        name: categoryName(id),
        parent_id: parentOf(id),
        starts_on: body.starts_on ?? '2026-11-01',
        ends_on: null,
      }))
    fund.categories = [...kept, ...added]
    fund.has_links = fund.categories.length > 0
    if (fund.has_links && fund.available === null) Object.assign(fund, { available: account.balance, payable: '0' })
    return HttpResponse.json(fund.categories)
  }),
]

function findGoal(id: unknown) {
  return db.goals.find((goal) => goal.id === Number(id))
}

function goalProblem(goal: StoredGoal): Response | null {
  const account = findAccount(goal.account_id)
  if (!account) return notFound('Account not found')
  if (account.kind !== 'asset') return invalid('A goal needs an asset account that holds the savings')
  if (db.goals.some((other) => other.id !== goal.id && !other.is_archived && other.account_id === goal.account_id)) {
    return conflict('This account already has an active goal')
  }
  return null
}

export const goalHandlers = [
  http.get(apiUrl('/v1/goals'), ({ request }) =>
    HttpResponse.json(goalList(new URL(request.url).searchParams.get('include_archived') === 'true')),
  ),
  http.post(apiUrl('/v1/goals'), async ({ request }) => {
    const body = (await request.json()) as CreateGoalBody
    const goal: StoredGoal = {
      id: nextId(),
      name: body.name,
      account_id: body.account_id,
      target_amount: body.target_amount,
      target_date: body.target_date ?? null,
      is_archived: false,
    }
    const problem = goalProblem(goal)
    if (problem) return problem
    db.goals.push(goal)
    return HttpResponse.json(computeGoal(goal), { status: 201 })
  }),
  http.patch(apiUrl('/v1/goals/:id'), async ({ params, request }) => {
    const goal = findGoal(params.id)
    if (!goal) return notFound('Goal not found')
    const body = (await request.json()) as UpdateGoalBody
    const next: StoredGoal = {
      ...goal,
      name: body.name ?? goal.name,
      account_id: body.account_id ?? goal.account_id,
      target_amount: body.target_amount ?? goal.target_amount,
      target_date: 'target_date' in body ? (body.target_date ?? null) : goal.target_date,
    }
    const problem = goalProblem(next)
    if (problem) return problem
    Object.assign(goal, next)
    return HttpResponse.json(computeGoal(goal))
  }),
  http.post(apiUrl('/v1/goals/:id/archive'), ({ params }) => {
    const goal = findGoal(params.id)
    if (!goal) return notFound('Goal not found')
    goal.is_archived = true
    return HttpResponse.json(computeGoal(goal))
  }),
  http.delete(apiUrl('/v1/goals/:id'), ({ params }) => {
    if (!findGoal(params.id)) return notFound('Goal not found')
    db.goals = db.goals.filter((goal) => goal.id !== Number(params.id))
    return new HttpResponse(null, { status: 204 })
  }),
]

function findLoan(id: unknown) {
  return db.loans.find((loan) => loan.id === Number(id))
}

function loanProblem(loan: StoredLoan): Response | null {
  if (parentOf(loan.category_id) === null) {
    return invalid('A loan needs an expense category inside a group (e.g. Créditos > Vehículo)')
  }
  if (loan.installments_total < 1 || loan.installments_total > 600) return invalid('installments_total must be between 1 and 600')
  if (db.loans.some((other) => other.id !== loan.id && !other.is_archived && other.category_id === loan.category_id)) {
    return conflict('Another active loan already uses this category')
  }
  return null
}

/** "Agregar a próximos pagos": the loan's monthly expense template. */
function loanRecurrence(loan: StoredLoan): Recurrence {
  return {
    id: nextId(),
    name: loan.name,
    kind: 'expense',
    amount: loan.installment_amount,
    currency: 'COP',
    is_estimate: false,
    account_id: loan.account_id ?? 0,
    to_account_id: null,
    category_id: loan.category_id,
    description: loan.name,
    payee: null,
    frequency: 'monthly',
    anchor_on: loan.first_due_on,
    ends_on: computeLoan(loan).last_installment_on,
    days_of_month: [Number(loan.first_due_on.slice(8, 10))],
    loan_id: loan.id,
    is_active: true,
    next_due_on: computeLoan(loan).next_installment?.due_on ?? null,
  }
}

export const loanHandlers = [
  http.get(apiUrl('/v1/loans'), ({ request }) =>
    HttpResponse.json(loanList(new URL(request.url).searchParams.get('include_archived') === 'true')),
  ),
  http.post(apiUrl('/v1/loans'), async ({ request }) => {
    const body = (await request.json()) as CreateLoanBody
    const loan: StoredLoan = {
      id: nextId(),
      name: body.name,
      installment_amount: body.installment_amount,
      installments_total: body.installments_total,
      first_due_on: body.first_due_on,
      category_id: body.category_id,
      account_id: body.account_id ?? null,
      is_archived: false,
      recurrence_id: null,
    }
    const problem = loanProblem(loan)
    if (problem) return problem
    if (body.add_to_upcoming) {
      if (loan.account_id === null) return invalid('Set the account that pays the loan first')
      const recurrence = loanRecurrence(loan)
      db.recurrences.push(recurrence)
      loan.recurrence_id = recurrence.id
    }
    db.loans.push(loan)
    return HttpResponse.json(computeLoan(loan), { status: 201 })
  }),
  http.patch(apiUrl('/v1/loans/:id'), async ({ params, request }) => {
    const loan = findLoan(params.id)
    if (!loan) return notFound('Loan not found')
    const body = (await request.json()) as UpdateLoanBody
    const next: StoredLoan = {
      ...loan,
      name: body.name ?? loan.name,
      installment_amount: body.installment_amount ?? loan.installment_amount,
      installments_total: body.installments_total ?? loan.installments_total,
      first_due_on: body.first_due_on ?? loan.first_due_on,
      category_id: body.category_id ?? loan.category_id,
      account_id: 'account_id' in body ? (body.account_id ?? null) : loan.account_id,
    }
    const problem = loanProblem(next)
    if (problem) return problem
    Object.assign(loan, next)
    return HttpResponse.json(computeLoan(loan))
  }),
  http.post(apiUrl('/v1/loans/:id/archive'), ({ params }) => {
    const loan = findLoan(params.id)
    if (!loan) return notFound('Loan not found')
    loan.is_archived = true
    return HttpResponse.json(computeLoan(loan))
  }),
  http.delete(apiUrl('/v1/loans/:id'), ({ params }) => {
    if (!findLoan(params.id)) return notFound('Loan not found')
    db.loans = db.loans.filter((loan) => loan.id !== Number(params.id))
    return new HttpResponse(null, { status: 204 })
  }),
]

const resolved = (recurrenceId: number, dueOn: string) =>
  db.occurrences.find((occurrence) => occurrence.recurrence_id === recurrenceId && occurrence.due_on === dueOn)

function pendingItem(recurrenceId: number, dueOn: string) {
  return db.upcoming.find((item) => item.recurrence_id === recurrenceId && item.due_on === dueOn)
}

export const upcomingHandlers = [
  http.get(apiUrl('/v1/reports/upcoming'), () =>
    HttpResponse.json({
      on: db.today,
      from: db.today,
      to: db.today,
      items: db.upcoming.filter((item) => item.type !== 'recurrence' || !resolved(item.recurrence_id ?? 0, item.due_on)),
    }),
  ),
  http.post(apiUrl('/v1/recurrences/:id/occurrences/:dueOn/confirm'), async ({ params, request }) => {
    const recurrenceId = Number(params.id)
    const dueOn = String(params.dueOn)
    const item = pendingItem(recurrenceId, dueOn)
    if (!item) return notFound('This recurrence has no occurrence on that date')
    const existing = resolved(recurrenceId, dueOn)
    if (existing) return conflict(`This occurrence is already ${existing.status}`)
    const body = ((await request.json().catch(() => ({}))) ?? {}) as ConfirmOccurrenceBody
    let transaction: Transaction | undefined
    if (body.transaction_id) {
      transaction = db.transactions.find((t) => t.id === body.transaction_id)
      if (!transaction) return notFound('Transaction not found')
      if (db.occurrences.some((occurrence) => occurrence.transaction_id === transaction?.id)) {
        return conflict('This transaction already belongs to another occurrence')
      }
    } else {
      const kind = item.kind ?? 'expense'
      const amount = body.amount ?? item.amount
      const description = body.description ?? item.name
      const occurredOn = body.occurred_on ?? dueOn
      transaction = createTransaction(
        kind === 'transfer'
          ? { kind, from_account_id: item.account_id, to_account_id: item.to_account_id ?? 0, amount, description, occurred_on: occurredOn }
          : { kind, account_id: item.account_id, category_id: item.category_id ?? 0, amount, description, occurred_on: occurredOn },
      )
      Object.assign(transaction, { source: 'recurrence', source_ref: `${recurrenceId}:${dueOn}` })
    }
    const occurrence = { recurrence_id: recurrenceId, due_on: dueOn, status: 'confirmed' as const, transaction_id: transaction.id }
    db.occurrences.push(occurrence)
    return HttpResponse.json({ ...occurrence, transaction }, { status: 201 })
  }),
  http.post(apiUrl('/v1/recurrences/:id/occurrences/:dueOn/skip'), ({ params }) => {
    const recurrenceId = Number(params.id)
    const dueOn = String(params.dueOn)
    if (!pendingItem(recurrenceId, dueOn)) return notFound('This recurrence has no occurrence on that date')
    const existing = resolved(recurrenceId, dueOn)
    if (existing) return conflict(`This occurrence is already ${existing.status}`)
    const occurrence = { recurrence_id: recurrenceId, due_on: dueOn, status: 'skipped' as const, transaction_id: null }
    db.occurrences.push(occurrence)
    return HttpResponse.json(occurrence, { status: 201 })
  }),
  http.delete(apiUrl('/v1/recurrences/:id/occurrences/:dueOn'), ({ params }) => {
    const occurrence = resolved(Number(params.id), String(params.dueOn))
    if (!occurrence) return notFound('This occurrence is not resolved')
    db.occurrences = db.occurrences.filter((item) => item !== occurrence)
    return new HttpResponse(null, { status: 204 })
  }),
]

function recurrenceProblem(recurrence: Recurrence): Response | null {
  if (recurrence.kind === 'transfer') {
    if (!recurrence.to_account_id) return invalid('to_account_id is required for transfers')
    if (recurrence.to_account_id === recurrence.account_id) return invalid('A transfer needs two different accounts')
    if (recurrence.category_id) return invalid('Transfers have no category')
  } else if (!recurrence.category_id) {
    return invalid(`category_id is required for ${recurrence.kind} templates`)
  }
  if (recurrence.ends_on && recurrence.ends_on < recurrence.anchor_on) return invalid('ends_on must be on or after anchor_on')
  return null
}

export const recurrenceHandlers = [
  http.get(apiUrl('/v1/recurrences'), () => HttpResponse.json(db.recurrences)),
  http.post(apiUrl('/v1/recurrences'), async ({ request }) => {
    const body = (await request.json()) as CreateRecurrenceBody
    const recurrence: Recurrence = {
      id: nextId(),
      name: body.name,
      kind: body.kind,
      amount: body.amount,
      currency: findAccount(body.account_id)?.currency ?? 'COP',
      is_estimate: body.is_estimate ?? false,
      account_id: body.account_id,
      to_account_id: body.to_account_id ?? null,
      category_id: body.category_id ?? null,
      description: body.description ?? null,
      payee: body.payee ?? null,
      frequency: body.frequency,
      anchor_on: body.anchor_on,
      ends_on: body.ends_on ?? null,
      days_of_month: body.days_of_month ?? [],
      loan_id: body.loan_id ?? null,
      is_active: body.is_active ?? true,
      next_due_on: body.anchor_on >= db.today ? body.anchor_on : null,
    }
    const problem = recurrenceProblem(recurrence)
    if (problem) return problem
    db.recurrences.push(recurrence)
    return HttpResponse.json(recurrence, { status: 201 })
  }),
  http.patch(apiUrl('/v1/recurrences/:id'), async ({ params, request }) => {
    const recurrence = db.recurrences.find((item) => item.id === Number(params.id))
    if (!recurrence) return notFound('Recurrence not found')
    const body = (await request.json()) as UpdateRecurrenceBody
    const next = { ...recurrence }
    for (const [key, value] of Object.entries(body)) if (value !== undefined) Object.assign(next, { [key]: value })
    const problem = recurrenceProblem(next)
    if (problem) return problem
    Object.assign(recurrence, next)
    return HttpResponse.json(recurrence)
  }),
  http.delete(apiUrl('/v1/recurrences/:id'), ({ params }) => {
    if (!db.recurrences.some((item) => item.id === Number(params.id))) return notFound('Recurrence not found')
    db.recurrences = db.recurrences.filter((item) => item.id !== Number(params.id))
    return new HttpResponse(null, { status: 204 })
  }),
]

export const handlers = [
  ...authHandlers,
  ...accountHandlers,
  ...categoryHandlers,
  ...ledgerHandlers,
  ...reportHandlers,
  ...apiKeyHandlers,
  ...budgetHandlers,
  ...fundHandlers,
  ...goalHandlers,
  ...loanHandlers,
  ...upcomingHandlers,
  ...recurrenceHandlers,
]
