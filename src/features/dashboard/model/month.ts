import type { CashFlow, Transaction } from '@/shared/api/types'
import { addMonths, daysInMonth, type ISODate, parseISODate, startOfMonth, toISODate } from '@/shared/lib/dates'
import { BASE_CURRENCY, formatMoney, type Minor, toMinor } from '@/shared/lib/money'
import { spendingOf } from '@/features/transactions/model/grouping'

export interface MonthWindow {
  today: ISODate
  monthStart: ISODate
  /** Day of the month today. */
  day: number
  days: number
  previousStart: ISODate
  previousEnd: ISODate
  /** Same day last month (clamped to its length): the comparison point. */
  previousSameDay: ISODate
  previousDays: number
}

export function monthWindow(today: ISODate): MonthWindow {
  const { year, month, day } = parseISODate(today)
  const previousStart = addMonths(startOfMonth(today), -1)
  const previous = parseISODate(previousStart)
  const previousDays = daysInMonth(previous.year, previous.month)
  return {
    today,
    monthStart: startOfMonth(today),
    day,
    days: daysInMonth(year, month),
    previousStart,
    previousEnd: toISODate(previous.year, previous.month, previousDays),
    previousSameDay: toISODate(previous.year, previous.month, Math.min(day, previousDays)),
    previousDays,
  }
}

/**
 * Cumulative net spending (expenses minus refunds, base currency) per day of a month:
 * index d holds the total from day 1 to day d (index 0 is 0). Stops at `untilDay`.
 */
export function cumulativeSpending(transactions: Transaction[], monthStart: ISODate, untilDay: number): Minor[] {
  const prefix = monthStart.slice(0, 8)
  const daily: Minor[] = Array.from({ length: untilDay + 1 }, () => 0n)
  for (const transaction of transactions) {
    if (!transaction.occurred_on.startsWith(prefix)) continue
    const day = Number(transaction.occurred_on.slice(8, 10))
    if (day >= 1 && day <= untilDay) daily[day] = (daily[day] ?? 0n) + spendingOf(transaction)
  }
  let running = 0n
  return daily.map((value) => (running += value))
}

const THRESHOLD = 100_000n // $ 1.000: closer than that reads as "the same"

/** The Inicio headline: this month's spending against the same point last month. */
export function spendingHeadline(current: Minor, previous: Minor): string {
  if (previous === 0n) return current === 0n ? 'Aún no hay gastos este mes' : `Llevas ${formatMoney(current)} gastados este mes`
  const diff = current - previous
  const absolute = diff < 0n ? -diff : diff
  if (absolute < THRESHOLD) return 'Vas igual que el mes pasado'
  // Round to thousands of pesos, as the prototype does.
  const rounded = ((absolute + 50_000n) / 100_000n) * 100_000n
  return `Vas ${formatMoney(rounded)} ${diff > 0n ? 'por encima' : 'por debajo'} del mes pasado`
}

export interface MonthFlow {
  month: string
  income: Minor
  expenses: Minor
  net: Minor
}

export function monthlyFlows(cashFlow: CashFlow): MonthFlow[] {
  return cashFlow.months.map((month) => ({
    month: month.month,
    income: toMinor(month.income, BASE_CURRENCY),
    expenses: toMinor(month.expenses, BASE_CURRENCY),
    net: toMinor(month.net, BASE_CURRENCY),
  }))
}
