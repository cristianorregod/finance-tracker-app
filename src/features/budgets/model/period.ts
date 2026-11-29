import { endOfMonth, formatDayMonth, formatMonthName, type ISODate } from '@/shared/lib/dates'

/** "Noviembre" for a calendar month, else "25 nov – 24 dic". */
export function periodLabel(startsOn: ISODate, endsOn: ISODate): string {
  if (startsOn.endsWith('-01') && endOfMonth(startsOn) === endsOn) return formatMonthName(startsOn)
  return `${formatDayMonth(startsOn)} – ${formatDayMonth(endsOn)}`
}
