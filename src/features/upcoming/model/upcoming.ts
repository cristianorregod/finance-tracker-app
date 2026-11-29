import type { UpcomingItem } from '@/shared/api/types'
import { formatDayMonth, formatMonthShort, parseISODate } from '@/shared/lib/dates'
import { formatMoney, toMinor } from '@/shared/lib/money'

export type RecurrenceItem = UpcomingItem & { type: 'recurrence'; recurrence_id: number }

export function isRecurrence(item: UpcomingItem): item is RecurrenceItem {
  return item.type === 'recurrence' && typeof item.recurrence_id === 'number'
}

/** "90:2026-11-30": how an occurrence travels in the URL (?pago=). */
export function occurrenceKey(item: RecurrenceItem): string {
  return `${item.recurrence_id}:${item.due_on}`
}

export interface UpcomingRow {
  key: string
  day: number
  month: string
  title: string
  meta: string
  amount: string
  income: boolean
  overdue: boolean
  /** "Parece registrado: Salario · 30 nov · $ 2.500.000" */
  match: string | null
}

/** One line of Próximos pagos, with the account names from the app's lookup. */
export function upcomingRow(item: UpcomingItem, accountName: (id: number) => string | undefined): UpcomingRow {
  const { day } = parseISODate(item.due_on)
  const meta: string[] = []
  if (item.overdue) meta.push('Atrasado')
  if (item.installment) meta.push(`Cuota ${item.installment.number} de ${item.installment.total}`)
  if (item.type === 'card_payment') {
    meta.push(item.statement_on ? `Extracto del ${formatDayMonth(item.statement_on)} (estimado)` : 'Deuda actual')
  }
  const account = accountName(item.account_id)
  if (account) meta.push(account)
  const amount = toMinor(item.amount, item.currency)
  const income = item.kind === 'income'
  // Estimated templates (utilities) read "≈"; card payments already say "(estimado)".
  const approximate = item.is_estimate && item.type === 'recurrence'
  const match = item.match
    ? `Parece registrado: ${item.match.description} · ${formatDayMonth(item.match.occurred_on)} · ${formatMoney(
        toMinor(item.match.amount, item.currency),
        item.currency,
      )}`
    : null
  return {
    key: isRecurrence(item) ? occurrenceKey(item) : `card:${item.account_id}:${item.due_on}`,
    day,
    month: formatMonthShort(item.due_on),
    title: item.type === 'card_payment' ? `Pago ${item.name}` : item.name,
    meta: meta.join(' · '),
    amount: `${approximate ? '≈ ' : ''}${income ? '+' : ''}${formatMoney(amount, item.currency)}`,
    income,
    overdue: item.overdue,
    match,
  }
}

/** "3 pendientes · 1 atrasado" */
export function upcomingSummary(items: UpcomingItem[]): string {
  const overdue = items.filter((item) => item.overdue).length
  const plural = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`
  const parts = [plural(items.length, 'pendiente', 'pendientes')]
  if (overdue) parts.push(plural(overdue, 'atrasado', 'atrasados'))
  return parts.join(' · ')
}
