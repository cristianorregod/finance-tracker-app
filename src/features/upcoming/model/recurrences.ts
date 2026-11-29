import type { Recurrence } from '@/shared/api/types'
import { dayOfWeek, formatDayMonth } from '@/shared/lib/dates'
import { formatMoney, toMinor } from '@/shared/lib/money'

const DAYS_OF_WEEK = ['domingos', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábados']

const dayLabel = (day: number) => (day >= 31 ? 'último' : String(day))

/** "Quincenal · días 15 y último", "Mensual · día 5", "Semanal · los viernes", "Anual · 15 mar". */
export function scheduleLabel(recurrence: Pick<Recurrence, 'frequency' | 'days_of_month' | 'anchor_on'>): string {
  const [first, second] = recurrence.days_of_month
  switch (recurrence.frequency) {
    case 'monthly':
      return `Mensual · día ${dayLabel(first ?? Number(recurrence.anchor_on.slice(8, 10)))}`
    case 'semimonthly':
      return `Quincenal · días ${dayLabel(first ?? 15)} y ${dayLabel(second ?? 31)}`
    case 'weekly':
    case 'biweekly': {
      const weekday = DAYS_OF_WEEK[dayOfWeek(recurrence.anchor_on)]
      return `${recurrence.frequency === 'weekly' ? 'Semanal' : 'Cada dos semanas'} · los ${weekday}`
    }
    case 'yearly':
      return `Anual · ${formatDayMonth(recurrence.anchor_on)}`
  }
}

export interface RecurrenceRow {
  title: string
  meta: string
  amount: string
  income: boolean
}

export function recurrenceRow(recurrence: Recurrence, accountName: (id: number) => string | undefined): RecurrenceRow {
  const parts = [scheduleLabel(recurrence)]
  const from = accountName(recurrence.account_id)
  const to = recurrence.to_account_id ? accountName(recurrence.to_account_id) : undefined
  if (from) parts.push(to ? `${from} → ${to}` : from)
  if (!recurrence.is_active) parts.push('Pausada')
  else if (recurrence.next_due_on) parts.push(`Próximo: ${formatDayMonth(recurrence.next_due_on)}`)
  const income = recurrence.kind === 'income'
  return {
    title: recurrence.name,
    meta: parts.join(' · '),
    amount: `${recurrence.is_estimate ? '≈ ' : ''}${income ? '+' : ''}${formatMoney(
      toMinor(recurrence.amount, recurrence.currency),
      recurrence.currency,
    )}`,
    income,
  }
}
