import { http, HttpResponse } from 'msw'
import type { Account, CreateAccountBody, NetWorth, UpdateAccountBody } from '@/shared/api/types'
import { BASE_CURRENCY, toDecimalString, toMinor } from '@/shared/lib/money'
import { apiUrl } from './api'
import { db, nextId } from './db'
import { makeAccount, sampleUser, tokenPair } from './fixtures'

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

export const handlers = [...authHandlers, ...accountHandlers]
