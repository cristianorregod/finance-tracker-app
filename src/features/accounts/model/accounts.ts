import type { Account, AccountType } from '@/shared/api/types'
import { BASE_CURRENCY, type Minor, toMinor } from '@/shared/lib/money'

export const ACCOUNT_TYPE_LABELS: Record<AccountType, string> = {
  checking: 'Cuenta corriente',
  savings: 'Ahorros',
  cash: 'Efectivo',
  digital_wallet: 'Billetera digital',
  investment: 'Inversión',
  credit_card: 'Tarjeta de crédito',
}

export const ACCOUNT_TYPES = Object.keys(ACCOUNT_TYPE_LABELS) as AccountType[]

/** Metro-line palette for accounts without a colour of their own. */
export const ACCOUNT_COLORS = [
  '#0a5cff',
  '#00a05a',
  '#ffb400',
  '#00a3e0',
  '#8e44ad',
  '#e6261f',
  '#ff6a13',
  '#d6006f',
] as const

export function accountColor(account: Pick<Account, 'id' | 'color'>): string {
  return account.color ?? ACCOUNT_COLORS[account.id % ACCOUNT_COLORS.length] ?? ACCOUNT_COLORS[0]
}

export const isCard = (account: Pick<Account, 'type'>) => account.type === 'credit_card'

export function balanceOf(account: Account): Minor {
  return toMinor(account.balance, account.currency)
}

/** Balance in the base currency, or null while the API has no rate for its currency. */
export function baseBalanceOf(account: Account): Minor | null {
  return account.balance_base === null ? null : toMinor(account.balance_base, BASE_CURRENCY)
}

export interface AccountGroups {
  local: Account[]
  foreign: Account[]
  cards: Account[]
}

/** Accounts as the Cuentas screen shows them: pesos, other currencies, then credit cards. */
export function groupAccounts(accounts: Account[]): AccountGroups {
  const sorted = [...accounts].sort((a, b) => a.sort_order - b.sort_order || a.name.localeCompare(b.name, 'es'))
  return {
    local: sorted.filter((a) => !isCard(a) && a.currency === BASE_CURRENCY),
    foreign: sorted.filter((a) => !isCard(a) && a.currency !== BASE_CURRENCY),
    cards: sorted.filter(isCard),
  }
}

export function accountMeta(account: Account): string {
  const parts = [ACCOUNT_TYPE_LABELS[account.type]]
  if (account.currency !== BASE_CURRENCY) parts.push(account.currency)
  if (account.institution && account.institution !== account.name) parts.push(account.institution)
  return parts.join(' · ')
}

/** "Corte 20 · pago 5" */
export function cardDaysLabel(account: Account): string {
  const parts = []
  if (account.statement_day) parts.push(`Corte ${account.statement_day}`)
  if (account.payment_due_day) parts.push(`pago ${account.payment_due_day}`)
  return parts.join(' · ') || ACCOUNT_TYPE_LABELS.credit_card
}
