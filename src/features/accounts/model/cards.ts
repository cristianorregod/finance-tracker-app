import type { Account } from '@/shared/api/types'
import { addMonths, daysInMonth, type ISODate, parseISODate, toISODate } from '@/shared/lib/dates'
import { type Minor, toMinor } from '@/shared/lib/money'
import { isCard } from './accounts'

/** Debt on a card as a positive amount (its balance is negative while it is owed). */
export function cardDebt(account: Account): Minor {
  const balance = toMinor(account.balance, account.currency)
  return balance < 0n ? -balance : 0n
}

/** Share of the limit in use, 0..1 (0 without a limit). */
export function cardUsage(account: Account): number {
  if (!account.credit_limit) return 0
  const limit = toMinor(account.credit_limit, account.currency)
  if (limit <= 0n) return 0
  return Number(cardDebt(account)) / Number(limit)
}

/** The day `day` of the month of `date`, clamped to that month's length. */
function dayInMonthOf(date: ISODate, day: number): ISODate {
  const { year, month } = parseISODate(date)
  return toISODate(year, month, Math.min(day, daysInMonth(year, month)))
}

/** Next occurrence of a day of the month, today included (31 becomes the month's last day). */
export function nextMonthlyDate(today: ISODate, day: number): ISODate {
  const thisMonth = dayInMonthOf(today, day)
  return thisMonth >= today ? thisMonth : dayInMonthOf(addMonths(today.slice(0, 8) + '01', 1), day)
}

export interface CardPayment {
  account: Account
  dueOn: ISODate
  amount: Minor
}

/**
 * Upcoming credit-card payments: each card with debt and a payment day, due on the next
 * payment day, for its current debt. The real statement amount may differ (purchases after
 * the cut belong to the next statement); the UI labels it as the current debt.
 */
export function upcomingCardPayments(accounts: Account[], today: ISODate): CardPayment[] {
  return accounts
    .filter((account) => isCard(account) && !account.is_archived && account.payment_due_day)
    .map((account) => ({
      account,
      dueOn: nextMonthlyDate(today, account.payment_due_day ?? 1),
      amount: cardDebt(account),
    }))
    .filter((payment) => payment.amount > 0n)
    .sort((a, b) => a.dueOn.localeCompare(b.dueOn) || a.account.name.localeCompare(b.account.name, 'es'))
}
