import type { BudgetStatus } from '@/shared/api/types'
import { addDays, addMonths, endOfMonth, formatDayMonth, formatMonthName, type ISODate } from '@/shared/lib/dates'

/** "Noviembre" for a calendar month, else "25 nov – 24 dic". */
export function periodLabel(startsOn: ISODate, endsOn: ISODate): string {
  if (startsOn.endsWith('-01') && endOfMonth(startsOn) === endsOn) return formatMonthName(startsOn)
  return `${formatDayMonth(startsOn)} – ${formatDayMonth(endsOn)}`
}

/** "Heredado de noviembre" (or "del periodo del 25 oct" when periods do not follow the month). */
export function inheritedLabel(inheritedFrom: ISODate): string {
  return inheritedFrom.endsWith('-01')
    ? `Heredado de ${formatMonthName(inheritedFrom).toLowerCase()}`
    : `Heredado del periodo del ${formatDayMonth(inheritedFrom)}`
}

type PeriodStatus = Pick<BudgetStatus, 'period'>

/** The day to ask the status for to see the previous period complete: its last day. */
export function previousPeriodOn(status: PeriodStatus): ISODate {
  return addDays(status.period.starts_on, -1)
}

/**
 * The day to ask for to see the next period: its natural last day, or null when that period
 * contains today (the default view) — and nothing past the current period is offered.
 */
export function nextPeriodOn(status: PeriodStatus, today: ISODate): ISODate | null | undefined {
  if (status.period.ends_on >= today) return undefined
  const nextStart = addDays(status.period.ends_on, 1)
  const nextEnd = addDays(addMonths(nextStart, 1), -1)
  return nextEnd >= today ? null : nextEnd
}

/** Days left after today in the period (0 on the last day). */
export function daysLeft(status: PeriodStatus): number {
  return Math.max(0, status.period.days - status.period.day)
}
