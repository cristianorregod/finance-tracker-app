import type { Account, Transaction } from '@/shared/api/types'
import { BASE_CURRENCY } from '@/shared/lib/money'
import { readJSON, writeJSON } from '@/shared/lib/storage'
import type { CategoryInfo, CategoryOptionGroup } from '@/features/categories/model/categories'
import type { EntryKind } from './draft'

export const LAST_ACCOUNTS_KEY = 'ft.lastAccounts'

type LastAccounts = Partial<Record<EntryKind, number>>

export function rememberAccount(kind: EntryKind, accountId: number): void {
  writeJSON(LAST_ACCOUNTS_KEY, { ...readJSON<LastAccounts>(LAST_ACCOUNTS_KEY, {}), [kind]: accountId })
}

const isCard = (account: Account) => account.type === 'credit_card'

/**
 * Default account for a kind: the last one used for it (if still active), else a sensible
 * first choice. Income never lands on a credit card.
 */
export function defaultAccount(kind: EntryKind, accounts: Account[]): number | null {
  const active = accounts.filter((account) => !account.is_archived)
  const last = readJSON<LastAccounts>(LAST_ACCOUNTS_KEY, {})[kind]
  const remembered = active.find((account) => account.id === last)
  if (remembered && !(kind === 'income' && isCard(remembered))) return remembered.id
  const assets = active.filter((account) => !isCard(account))
  const preferred =
    kind === 'expense' || kind === 'refund'
      ? active[0]
      : (assets.find((account) => account.type === 'checking' && account.currency === BASE_CURRENCY) ?? assets[0])
  return preferred?.id ?? null
}

/** Another active account for the other side of a transfer, preferring the same currency. */
export function defaultTransferTarget(fromId: number | null, accounts: Account[]): number | null {
  const active = accounts.filter((account) => !account.is_archived && account.id !== fromId)
  const from = accounts.find((account) => account.id === fromId)
  return (active.find((account) => account.currency === from?.currency) ?? active[0])?.id ?? null
}

/**
 * The categories used most often in recent movements (computed on the client), topped up
 * with the rest of that kind so there are always `count` chips.
 */
export function frequentCategories(
  transactions: Transaction[],
  options: CategoryOptionGroup[],
  count = 8,
): CategoryInfo[] {
  const available = options.flatMap((group) => group.options)
  const byId = new Map(available.map((category) => [category.id, category]))
  const uses = new Map<number, number>()
  for (const transaction of transactions) {
    const id = transaction.category_id
    if (id !== null && byId.has(id)) uses.set(id, (uses.get(id) ?? 0) + 1)
  }
  const ranked = [...uses.entries()]
    .sort((a, b) => b[1] - a[1])
    .flatMap(([id]) => {
      const category = byId.get(id)
      return category ? [category] : []
    })
  const rest = available.filter((category) => !uses.has(category.id))
  return [...ranked, ...rest].slice(0, count)
}
