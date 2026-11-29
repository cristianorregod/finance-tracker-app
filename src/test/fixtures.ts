import type { Account, TokenPair, User } from '@/shared/api/types'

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
    ...overrides,
  }
}
