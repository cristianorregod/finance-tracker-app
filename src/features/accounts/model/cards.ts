import type { Account, CardStatement, FundCard } from '@/shared/api/types'
import { addMonths, daysInMonth, formatDayMonth, type ISODate, parseISODate, toISODate } from '@/shared/lib/dates'
import { formatMoney, type Minor, toMinor } from '@/shared/lib/money'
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

/** How a card's next payment reads on Cuentas and in its detail. */
export interface StatementView {
  /** "Próximo pago $ 1.300.000 · 5 dic", or the current debt without statement days. */
  headline: string
  estimated: boolean
  /** "Ciclo en curso $ 200.000 desde el corte del 20 nov" */
  cycle: string | null
}

export function statementView(statement: CardStatement): StatementView {
  const due = toMinor(statement.amount_due, statement.currency)
  if (!statement.statement_on || !statement.due_on) {
    return { headline: `Deuda actual ${formatMoney(due, statement.currency)}`, estimated: false, cycle: null }
  }
  const cycle = statement.current_cycle ? toMinor(statement.current_cycle, statement.currency) : 0n
  return {
    headline:
      due > 0n
        ? `Próximo pago ${formatMoney(due, statement.currency)} · ${formatDayMonth(statement.due_on)}`
        : `Extracto del ${formatDayMonth(statement.statement_on)} pagado`,
    estimated: statement.is_estimate !== false,
    cycle:
      cycle !== 0n
        ? `Ciclo en curso ${formatMoney(cycle, statement.currency)} desde el corte del ${formatDayMonth(statement.statement_on)}`
        : null,
  }
}

/**
 * What the pay-card shortcut prefills: from a fund, that fund's share of the last statement;
 * otherwise the statement's amount due (the current debt when the card has no statement days).
 * Falls back to the current debt when the reports are not available.
 */
export function cardPaymentAmount(card: Account, statement?: CardStatement, fundCard?: FundCard): Minor {
  if (fundCard) {
    const share = toMinor(fundCard.statement_payable, card.currency)
    if (share > 0n) return share
  }
  if (statement) return toMinor(statement.amount_due, statement.currency)
  return cardDebt(card)
}
