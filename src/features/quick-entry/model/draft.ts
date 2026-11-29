import type {
  Account,
  CategorizedTransactionBody,
  Transaction,
  TransferBody,
  UpdateTransactionBody,
} from '@/shared/api/types'
import type { ISODate } from '@/shared/lib/dates'
import { isISODate } from '@/shared/lib/dates'
import {
  BASE_CURRENCY,
  formatAmountInput,
  formatMoney,
  formatSigned,
  type Minor,
  parseAmount,
  toDecimalString,
  toMinor,
} from '@/shared/lib/money'
import type { CategoryIndex } from '@/features/categories/model/categories'

export type EntryKind = 'expense' | 'income' | 'transfer' | 'refund'

export const ENTRY_KINDS: { value: EntryKind; label: string }[] = [
  { value: 'expense', label: 'Gasto' },
  { value: 'income', label: 'Ingreso' },
  { value: 'transfer', label: 'Transferir' },
  { value: 'refund', label: 'Devolución' },
]

export const SAVED_MESSAGES: Record<EntryKind, string> = {
  expense: 'Gasto guardado',
  income: 'Ingreso guardado',
  transfer: 'Transferencia guardada',
  refund: 'Devolución guardada',
}

export interface SplitLine {
  amount: string
  categoryId: number | null
}

export interface Draft {
  kind: EntryKind
  amount: string
  categoryId: number | null
  accountId: number | null
  toAccountId: number | null
  toAmount: string
  date: ISODate
  description: string
  split: boolean
  lines: SplitLine[]
}

export const MAX_DESCRIPTION = 120

/** Category kind a movement of this kind uses (refunds give back an expense). */
export function categoryKindOf(kind: EntryKind): 'income' | 'expense' {
  return kind === 'income' ? 'income' : 'expense'
}

export function emptyLines(): SplitLine[] {
  return [
    { amount: '', categoryId: null },
    { amount: '', categoryId: null },
  ]
}

export interface Context {
  accounts: Map<number, Account>
  categories: CategoryIndex
}

const currencyOf = (ctx: Context, id: number | null) =>
  (id !== null ? ctx.accounts.get(id)?.currency : undefined) ?? BASE_CURRENCY

/** Currency of the amount field (the source account's). */
export function draftCurrency(draft: Draft, ctx: Context): string {
  return currencyOf(ctx, draft.accountId)
}

export function isCrossCurrency(draft: Draft, ctx: Context): boolean {
  return (
    draft.kind === 'transfer' &&
    draft.toAccountId !== null &&
    currencyOf(ctx, draft.accountId) !== currencyOf(ctx, draft.toAccountId)
  )
}

/**
 * Switch the kind as the prototype does: drop a category of the wrong kind, leave split mode
 * outside expenses, keep income off credit cards and keep a transfer between two accounts.
 */
export function switchKind(
  draft: Draft,
  kind: EntryKind,
  ctx: Context,
  defaults: { income: number | null; transferTarget: (from: number | null) => number | null },
): Draft {
  const next: Draft = { ...draft, kind }
  const category = draft.categoryId !== null ? ctx.categories.get(draft.categoryId) : undefined
  if (category && category.kind !== categoryKindOf(kind)) next.categoryId = null
  if (kind !== 'expense') next.split = false
  if (kind === 'income' && next.accountId !== null && ctx.accounts.get(next.accountId)?.type === 'credit_card') {
    next.accountId = defaults.income
  }
  if (kind === 'transfer' && (next.toAccountId === null || next.toAccountId === next.accountId)) {
    next.toAccountId = defaults.transferTarget(next.accountId)
  }
  return next
}

/** What is left to assign across split lines: total − lines (null without a total). */
export function splitRemaining(draft: Draft, ctx: Context): Minor | null {
  const currency = draftCurrency(draft, ctx)
  const total = parseAmount(draft.amount, currency)
  if (total === null || total <= 0n) return null
  const assigned = draft.lines.reduce((sum, line) => {
    const value = parseAmount(line.amount, currency)
    return value !== null && value > 0n ? sum + value : sum
  }, 0n)
  return total - assigned
}

export function remainingLabel(remaining: Minor | null, currency: string): string {
  if (remaining === 0n) return 'Todo asignado'
  return `Por asignar: ${formatSigned(remaining ?? 0n, currency)}`
}

export type Submission =
  | { type: 'single'; body: CategorizedTransactionBody | TransferBody }
  | { type: 'batch'; bodies: CategorizedTransactionBody[] }

export type BuildResult = { ok: true; submission: Submission } | { ok: false; error: string }

const fail = (error: string): BuildResult => ({ ok: false, error })

/** Validate a draft and build the API request, with the prototype's messages. */
export function buildSubmission(draft: Draft, ctx: Context): BuildResult {
  const account = draft.accountId !== null ? ctx.accounts.get(draft.accountId) : undefined
  if (!account) return fail('Elige una cuenta.')
  const currency = account.currency
  const amount = parseAmount(draft.amount, currency)
  if (amount === null || amount <= 0n) return fail('Escribe un monto mayor que cero.')
  if (!draft.date || !isISODate(draft.date)) return fail('Elige una fecha.')
  const description = draft.description.trim().slice(0, MAX_DESCRIPTION)
  const common = { occurred_on: draft.date, amount: toDecimalString(amount, currency) }

  if (draft.kind === 'transfer') {
    const target = draft.toAccountId !== null ? ctx.accounts.get(draft.toAccountId) : undefined
    if (!target || target.id === account.id) return fail('Elige dos cuentas distintas.')
    const body: TransferBody = {
      ...common,
      kind: 'transfer',
      from_account_id: account.id,
      to_account_id: target.id,
      description: description || `Transferencia a ${target.name}`,
    }
    if (target.currency !== currency) {
      const toAmount = parseAmount(draft.toAmount, target.currency)
      if (toAmount === null || toAmount <= 0n) return fail(`Indica cuánto recibes en ${target.currency}.`)
      body.to_amount = toDecimalString(toAmount, target.currency)
    }
    return { ok: true, submission: { type: 'single', body } }
  }

  if (draft.kind === 'expense' && draft.split) {
    const lines = draft.lines
      .map((line) => ({ value: parseAmount(line.amount, currency), categoryId: line.categoryId }))
      .filter((line) => (line.value !== null && line.value > 0n) || line.categoryId !== null)
    if (lines.length < 2) return fail('Una compra dividida necesita al menos dos líneas.')
    if (lines.some((line) => line.value === null || line.value <= 0n || line.categoryId === null)) {
      return fail('Cada línea necesita monto y categoría.')
    }
    const sum = lines.reduce((total, line) => total + (line.value ?? 0n), 0n)
    if (sum !== amount) {
      return fail(`Las líneas suman ${formatMoney(sum, currency)} y el total es ${formatMoney(amount, currency)}.`)
    }
    const bodies = lines.map<CategorizedTransactionBody>((line) => ({
      kind: 'expense',
      occurred_on: draft.date,
      account_id: account.id,
      category_id: line.categoryId ?? 0,
      amount: toDecimalString(line.value ?? 0n, currency),
      description: description || 'Compra dividida',
    }))
    return { ok: true, submission: { type: 'batch', bodies } }
  }

  const category = draft.categoryId !== null ? ctx.categories.get(draft.categoryId) : undefined
  if (!category) return fail('Elige una categoría.')
  return {
    ok: true,
    submission: {
      type: 'single',
      body: {
        ...common,
        kind: draft.kind,
        account_id: account.id,
        category_id: category.id,
        description: description || category.name,
      },
    },
  }
}

/** The PATCH body for an edited movement (the kind never changes). */
export function toUpdateBody(submission: Submission): UpdateTransactionBody {
  if (submission.type !== 'single') throw new Error('Split purchases are not edited')
  const body = submission.body
  if (body.kind === 'transfer') {
    return {
      occurred_on: body.occurred_on,
      description: body.description,
      from_account_id: body.from_account_id,
      to_account_id: body.to_account_id,
      amount: body.amount,
      to_amount: body.to_amount ?? null,
    }
  }
  return {
    occurred_on: body.occurred_on,
    description: body.description,
    account_id: body.account_id,
    category_id: body.category_id,
    amount: body.amount,
  }
}

const absolute = (decimal: string, currency: string) => {
  const minor = toMinor(decimal, currency)
  return minor < 0n ? -minor : minor
}

/** A stored movement as the PATCH body that restores it (undo of an edit). */
export function restoreBody(transaction: Transaction): UpdateTransactionBody {
  const common = { occurred_on: transaction.occurred_on, description: transaction.description }
  if (transaction.kind === 'transfer') {
    const out = transaction.entries.find((entry) => entry.amount.startsWith('-'))
    const into = transaction.entries.find((entry) => !entry.amount.startsWith('-'))
    if (!out || !into) return common
    return {
      ...common,
      from_account_id: out.account_id,
      to_account_id: into.account_id,
      amount: toDecimalString(absolute(out.amount, out.currency), out.currency),
      to_amount: out.currency !== into.currency ? toDecimalString(absolute(into.amount, into.currency), into.currency) : null,
    }
  }
  const entry = transaction.entries[0]
  if (!entry) return common
  return {
    ...common,
    account_id: entry.account_id,
    category_id: transaction.category_id,
    amount: toDecimalString(absolute(entry.amount, entry.currency), entry.currency),
  }
}

/** A draft to edit a stored movement. */
export function draftFromTransaction(transaction: Transaction): Draft {
  const base: Draft = {
    kind: transaction.kind === 'adjustment' ? 'expense' : transaction.kind,
    amount: '',
    categoryId: transaction.category_id,
    accountId: null,
    toAccountId: null,
    toAmount: '',
    date: transaction.occurred_on,
    description: transaction.description,
    split: false,
    lines: [],
  }
  if (transaction.kind === 'transfer') {
    const out = transaction.entries.find((entry) => entry.amount.startsWith('-'))
    const into = transaction.entries.find((entry) => !entry.amount.startsWith('-'))
    return {
      ...base,
      accountId: out?.account_id ?? null,
      toAccountId: into?.account_id ?? null,
      amount: out ? formatAmountInput(absolute(out.amount, out.currency), out.currency) : '',
      toAmount:
        into && out && into.currency !== out.currency
          ? formatAmountInput(absolute(into.amount, into.currency), into.currency)
          : '',
    }
  }
  const entry = transaction.entries[0]
  return {
    ...base,
    accountId: entry?.account_id ?? null,
    amount: entry ? formatAmountInput(absolute(entry.amount, entry.currency), entry.currency) : '',
  }
}
