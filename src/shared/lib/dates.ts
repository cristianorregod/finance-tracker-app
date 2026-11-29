/**
 * Calendar dates as plain `YYYY-MM-DD` strings in the user's time zone (America/Bogota).
 *
 * Never parse them with `new Date('YYYY-MM-DD')`: that reads UTC midnight, which is the
 * previous evening in Bogota and shifts the day. Arithmetic here uses Date.UTC on the parsed
 * parts, so no local offset is ever involved.
 */

export type ISODate = string

export const TIME_ZONE = 'America/Bogota'

const DAYS = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'] as const
const MONTHS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'] as const
const MONTH_NAMES = [
  'enero',
  'febrero',
  'marzo',
  'abril',
  'mayo',
  'junio',
  'julio',
  'agosto',
  'septiembre',
  'octubre',
  'noviembre',
  'diciembre',
] as const

const ISO_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/

export interface DateParts {
  year: number
  month: number
  day: number
}

const pad = (n: number): string => String(n).padStart(2, '0')

export function toISODate(year: number, month: number, day: number): ISODate {
  return `${String(year).padStart(4, '0')}-${pad(month)}-${pad(day)}`
}

export function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate()
}

export function isISODate(value: string): boolean {
  const match = ISO_PATTERN.exec(value)
  if (!match) return false
  const [year, month, day] = match.slice(1).map(Number) as [number, number, number]
  return month >= 1 && month <= 12 && day >= 1 && day <= daysInMonth(year, month)
}

export function parseISODate(value: ISODate): DateParts {
  if (!isISODate(value)) throw new Error(`Invalid date: ${value}`)
  const [year, month, day] = value.split('-').map(Number) as [number, number, number]
  return { year, month, day }
}

/** Today in the given time zone. */
export function todayISO(timeZone: string = TIME_ZONE, now: Date = new Date()): ISODate {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now)
  const get = (type: string) => parts.find((part) => part.type === type)?.value ?? ''
  return `${get('year')}-${get('month')}-${get('day')}`
}

function fromUTC(date: Date): ISODate {
  return toISODate(date.getUTCFullYear(), date.getUTCMonth() + 1, date.getUTCDate())
}

export function addDays(value: ISODate, days: number): ISODate {
  const { year, month, day } = parseISODate(value)
  return fromUTC(new Date(Date.UTC(year, month - 1, day + days)))
}

/** Same day `months` later, clamped to the length of the target month (31 jan + 1 → 28 feb). */
export function addMonths(value: ISODate, months: number): ISODate {
  const { year, month, day } = parseISODate(value)
  const index = year * 12 + (month - 1) + months
  const targetYear = Math.floor(index / 12)
  const targetMonth = (index % 12) + 1
  return toISODate(targetYear, targetMonth, Math.min(day, daysInMonth(targetYear, targetMonth)))
}

export function startOfMonth(value: ISODate): ISODate {
  const { year, month } = parseISODate(value)
  return toISODate(year, month, 1)
}

export function endOfMonth(value: ISODate): ISODate {
  const { year, month } = parseISODate(value)
  return toISODate(year, month, daysInMonth(year, month))
}

/** 0 = Sunday … 6 = Saturday. */
export function dayOfWeek(value: ISODate): number {
  const { year, month, day } = parseISODate(value)
  return new Date(Date.UTC(year, month - 1, day)).getUTCDay()
}

/** "sáb 28 nov" */
export function formatDay(value: ISODate): string {
  const { month, day } = parseISODate(value)
  return `${DAYS[dayOfWeek(value)]} ${day} ${MONTHS[month - 1]}`
}

/** "sáb 28 nov 2026" */
export function formatDayWithYear(value: ISODate): string {
  return `${formatDay(value)} ${parseISODate(value).year}`
}

/** "28 nov" */
export function formatDayMonth(value: ISODate): string {
  const { month, day } = parseISODate(value)
  return `${day} ${MONTHS[month - 1]}`
}

/** Short month for a date or a `YYYY-MM` month: "nov". */
export function formatMonthShort(value: string): string {
  const month = Number(value.slice(5, 7))
  return MONTHS[month - 1] ?? value
}

/** "Noviembre" */
export function formatMonthName(value: string): string {
  const month = Number(value.slice(5, 7))
  const name = MONTH_NAMES[month - 1] ?? value
  return name.charAt(0).toUpperCase() + name.slice(1)
}

/** "nov 2026" */
export function formatMonthYear(value: string): string {
  return `${formatMonthShort(value)} ${value.slice(0, 4)}`
}
