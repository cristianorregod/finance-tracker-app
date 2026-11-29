import type { Account, Entry, Transaction, TransactionKind, TransactionSource } from '@/shared/api/types'
import { BASE_CURRENCY, type CurrencyCode, type Minor, toMinor } from '@/shared/lib/money'
import type { CategoryIndex } from '@/features/categories/model/categories'
import type { MovementItem } from './grouping'

export const KIND_LABELS: Record<TransactionKind, string> = {
  expense: 'Gasto',
  income: 'Ingreso',
  transfer: 'Transferencia',
  refund: 'Devolución',
  adjustment: 'Ajuste',
}

export const SOURCE_LABELS: Record<TransactionSource, string> = {
  manual: 'registro manual',
  quick_entry: 'captura rápida',
  api: 'registro por API',
  migration: 'migrado',
  recurrence: 'pago recurrente',
}

const MUTED_LINE = 'var(--mute)'

export interface Lookups {
  accounts: Map<number, Account>
  categories: CategoryIndex
}

export function accountName(lookups: Lookups, id: number): string {
  return lookups.accounts.get(id)?.name ?? 'Cuenta'
}

const abs = (value: Minor): Minor => (value < 0n ? -value : value)

export interface Leg {
  accountId: number
  currency: CurrencyCode
  /** Absolute amount in the account currency. */
  amount: Minor
  /** Absolute amount in the base currency. */
  base: Minor
}

function leg(entry: Entry): Leg {
  return {
    accountId: entry.account_id,
    currency: entry.currency,
    amount: abs(toMinor(entry.amount, entry.currency)),
    base: abs(toMinor(entry.amount_base, BASE_CURRENCY)),
  }
}

/** For a transfer: the leg leaving one account and the one arriving at the other. */
export function transferLegs(transaction: Transaction): { from: Leg; to: Leg } | null {
  const out = transaction.entries.find((entry) => toMinor(entry.amount, entry.currency) < 0n)
  const into = transaction.entries.find((entry) => toMinor(entry.amount, entry.currency) > 0n)
  return out && into ? { from: leg(out), to: leg(into) } : null
}

export function mainLeg(transaction: Transaction): Leg | null {
  const entry = transaction.entries[0]
  return entry ? leg(entry) : null
}

/** Signed amount of a single-entry movement, in its account currency. */
export function signedAmount(transaction: Transaction): Minor {
  const entry = transaction.entries[0]
  return entry ? toMinor(entry.amount, entry.currency) : 0n
}

export type RowSign = 'minus' | 'plus' | 'none' | 'auto'
export type RowTone = 'default' | 'pos' | 'muted'

export interface RowView {
  title: string
  meta: string
  station: { variant: 'default' | 'transfer' | 'split'; color: string; color2?: string }
  amount: { minor: Minor; currency: CurrencyCode; sign: RowSign; tone: RowTone; secondary?: { minor: Minor; currency: CurrencyCode; approx: boolean } }
}

/** Everything a list row shows for a movement (or a split purchase). */
export function describeItem(item: MovementItem, lookups: Lookups): RowView {
  const [first] = item.members
  if (!first) throw new Error('Empty movement item')
  const category = (t: Transaction) => (t.category_id ? lookups.categories.get(t.category_id) : undefined)

  if (item.members.length > 1) {
    const legs = item.members.map(mainLeg).filter((l): l is Leg => l !== null)
    const currency = legs[0]?.currency ?? BASE_CURRENCY
    return {
      title: first.payee || first.description,
      meta: `Compra dividida · ${item.members.map((t) => category(t)?.name ?? 'Sin categoría').join(' + ')}`,
      station: {
        variant: 'split',
        color: category(first)?.color ?? MUTED_LINE,
        color2: category(item.members[1] ?? first)?.color ?? MUTED_LINE,
      },
      amount: { minor: legs.reduce((sum, l) => sum + l.amount, 0n), currency, sign: 'minus', tone: 'default' },
    }
  }

  if (first.kind === 'transfer') {
    const legs = transferLegs(first)
    const from = legs ? accountName(lookups, legs.from.accountId) : 'Cuenta'
    const to = legs ? accountName(lookups, legs.to.accountId) : 'Cuenta'
    return {
      title: first.description,
      meta: `${from} → ${to}`,
      station: { variant: 'transfer', color: MUTED_LINE },
      amount: {
        minor: legs?.from.amount ?? 0n,
        currency: legs?.from.currency ?? BASE_CURRENCY,
        sign: 'none',
        tone: 'muted',
        secondary:
          legs && legs.to.currency !== legs.from.currency
            ? { minor: legs.to.amount, currency: legs.to.currency, approx: false }
            : undefined,
      },
    }
  }

  const main = mainLeg(first)
  const account = main ? accountName(lookups, main.accountId) : 'Cuenta'
  const foreign = main && main.currency !== BASE_CURRENCY
  const secondary = foreign && main ? { minor: main.base, currency: BASE_CURRENCY, approx: true } : undefined

  if (first.kind === 'adjustment') {
    return {
      title: first.description,
      meta: `Ajuste · ${account}`,
      station: { variant: 'default', color: MUTED_LINE },
      amount: { minor: signedAmount(first), currency: main?.currency ?? BASE_CURRENCY, sign: 'auto', tone: 'default', secondary },
    }
  }

  const info = category(first)
  return {
    title: first.description,
    meta: `${info?.name ?? 'Sin categoría'} · ${account}`,
    station: { variant: 'default', color: info?.color ?? MUTED_LINE },
    amount: {
      minor: main?.amount ?? 0n,
      currency: main?.currency ?? BASE_CURRENCY,
      sign: first.kind === 'expense' ? 'minus' : 'plus',
      tone: first.kind === 'expense' ? 'default' : 'pos',
      secondary,
    },
  }
}
