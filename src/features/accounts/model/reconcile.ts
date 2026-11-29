import type { Account, AdjustmentBody } from '@/shared/api/types'
import type { ISODate } from '@/shared/lib/dates'
import { formatMoney, type Minor, parseAmount, toDecimalString } from '@/shared/lib/money'
import { balanceOf, isCard } from './accounts'

/** Description of the adjustment created when reconciling (the same one the migration uses). */
export const RECONCILIATION_DESCRIPTION = 'Ajuste de conciliación'

type Reconcilable = Pick<Account, 'type' | 'currency'>

const LEADING_MINUS = /^[-−]\s*/

/**
 * The real balance the person typed, signed as the ledger stores it. On a credit card they
 * type the real debt, which becomes −debt (a negative debt is money in favour). Null when the
 * text is not an amount.
 */
export function parseRealBalance(input: string, account: Reconcilable): Minor | null {
  const text = input.trim()
  const negative = LEADING_MINUS.test(text)
  const amount = parseAmount(text.replace(LEADING_MINUS, ''), account.currency)
  if (amount === null) return null
  const typed = negative ? -amount : amount
  return isCard(account) ? -typed : typed
}

/** What the adjustment must add to the computed balance to reach the real one. */
export function reconciliationDifference(account: Account, real: Minor): Minor {
  return real - balanceOf(account)
}

/** The current balance as the person reads it in the form: the debt for a card. */
export function displayedBalance(account: Account): Minor {
  const balance = balanceOf(account)
  return isCard(account) ? -balance : balance
}

/** One line explaining what the adjustment does, or that nothing is needed. */
export function describeDifference(account: Reconcilable, difference: Minor): string {
  if (difference === 0n) return 'El saldo ya cuadra: no hace falta un ajuste.'
  const amount = formatMoney(difference, account.currency)
  if (isCard(account)) return difference > 0n ? `La deuda baja ${amount}.` : `La deuda sube ${amount}.`
  return difference > 0n ? `El saldo sube ${amount}.` : `El saldo baja ${amount}.`
}

/** The adjustment that brings the account to its real balance, dated `today`. */
export function toReconciliationBody(
  account: Pick<Account, 'id' | 'currency'>,
  difference: Minor,
  today: ISODate,
): AdjustmentBody {
  return {
    kind: 'adjustment',
    account_id: account.id,
    amount: toDecimalString(difference, account.currency),
    description: RECONCILIATION_DESCRIPTION,
    occurred_on: today,
  }
}
