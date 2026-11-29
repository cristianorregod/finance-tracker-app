import type {
  Account,
  CreateRecurrenceBody,
  Frequency,
  Recurrence,
  RecurrenceKind,
  UpdateRecurrenceBody,
} from '@/shared/api/types'
import { dayOfWeek, formatDayMonth, isISODate } from '@/shared/lib/dates'
import { formatAmountInput, formatMoney, parseAmount, toDecimalString, toMinor } from '@/shared/lib/money'

export const KIND_OPTIONS = [
  { value: 'expense', label: 'Gasto' },
  { value: 'income', label: 'Ingreso' },
  { value: 'transfer', label: 'Transferencia' },
] as const satisfies readonly { value: RecurrenceKind; label: string }[]

export const FREQUENCY_LABELS: Record<Frequency, string> = {
  weekly: 'Semanal',
  biweekly: 'Cada dos semanas',
  monthly: 'Mensual',
  semimonthly: 'Quincenal (dos días al mes)',
  yearly: 'Anual',
}

export const FREQUENCIES = Object.keys(FREQUENCY_LABELS) as Frequency[]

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

export interface RecurrenceFormValues {
  kind: RecurrenceKind
  name: string
  amount: string
  isEstimate: boolean
  accountId: string
  toAccountId: string
  categoryId: string
  frequency: Frequency
  anchorOn: string
  firstDay: string
  secondDay: string
  endsOn: string
  isActive: boolean
}

export type RecurrenceFormErrors = Partial<Record<keyof RecurrenceFormValues, string>>

export const MAX_RECURRENCE_NAME = 60

export function emptyRecurrenceForm(today: string): RecurrenceFormValues {
  return {
    kind: 'expense',
    name: '',
    amount: '',
    isEstimate: false,
    accountId: '',
    toAccountId: '',
    categoryId: '',
    frequency: 'monthly',
    anchorOn: today,
    firstDay: '',
    secondDay: '',
    endsOn: '',
    isActive: true,
  }
}

export function recurrenceFormFrom(recurrence: Recurrence): RecurrenceFormValues {
  const [first, second] = recurrence.days_of_month
  return {
    kind: recurrence.kind,
    name: recurrence.name,
    amount: formatAmountInput(toMinor(recurrence.amount, recurrence.currency), recurrence.currency),
    isEstimate: recurrence.is_estimate,
    accountId: String(recurrence.account_id),
    toAccountId: recurrence.to_account_id ? String(recurrence.to_account_id) : '',
    categoryId: recurrence.category_id ? String(recurrence.category_id) : '',
    frequency: recurrence.frequency,
    anchorOn: recurrence.anchor_on,
    firstDay: first ? String(first) : '',
    secondDay: second ? String(second) : '',
    endsOn: recurrence.ends_on ?? '',
    isActive: recurrence.is_active,
  }
}

const dayOf = (text: string) => {
  const value = Number(text.trim())
  return /^\d+$/.test(text.trim()) && value >= 1 && value <= 31 ? value : null
}

/** Days of the month the frequency uses: one (monthly, the first date's day if empty) or two. */
export function daysOfMonth(values: RecurrenceFormValues): number[] {
  if (values.frequency === 'monthly') {
    const day = dayOf(values.firstDay)
    return day ? [day] : []
  }
  if (values.frequency === 'semimonthly') return [dayOf(values.firstDay), dayOf(values.secondDay)].filter((d) => d !== null)
  return []
}

export function validateRecurrenceForm(values: RecurrenceFormValues, currency: string): RecurrenceFormErrors {
  const errors: RecurrenceFormErrors = {}
  const name = values.name.trim()
  if (!name) errors.name = 'Escribe un nombre.'
  else if (name.length > MAX_RECURRENCE_NAME) errors.name = `Máximo ${MAX_RECURRENCE_NAME} caracteres.`
  const amount = parseAmount(values.amount, currency)
  if (amount === null || amount <= 0n) errors.amount = 'Escribe un monto mayor que cero.'
  if (!values.accountId) errors.accountId = 'Elige la cuenta.'
  if (values.kind === 'transfer') {
    if (!values.toAccountId) errors.toAccountId = 'Elige la cuenta que recibe.'
    else if (values.toAccountId === values.accountId) errors.toAccountId = 'Elige dos cuentas distintas.'
  } else if (!values.categoryId) errors.categoryId = 'Elige una categoría.'
  if (!isISODate(values.anchorOn)) errors.anchorOn = 'Elige la primera fecha.'
  if (values.frequency === 'monthly' && values.firstDay.trim() && dayOf(values.firstDay) === null) {
    errors.firstDay = 'Un día entre 1 y 31.'
  }
  if (values.frequency === 'semimonthly') {
    const days = daysOfMonth(values)
    if (days.length < 2) errors.firstDay = 'Escribe dos días entre 1 y 31 (31 es el último día).'
    else if (days[0] === days[1]) errors.firstDay = 'Escribe dos días distintos.'
  }
  if (values.endsOn && (!isISODate(values.endsOn) || values.endsOn < values.anchorOn)) {
    errors.endsOn = 'Debe ser igual o posterior a la primera fecha.'
  }
  return errors
}

function common(values: RecurrenceFormValues, currency: string) {
  const transfer = values.kind === 'transfer'
  return {
    name: values.name.trim(),
    kind: values.kind,
    amount: toDecimalString(parseAmount(values.amount, currency) ?? 0n, currency),
    is_estimate: values.isEstimate,
    account_id: Number(values.accountId),
    to_account_id: transfer ? Number(values.toAccountId) : null,
    category_id: transfer ? null : Number(values.categoryId),
    frequency: values.frequency,
    anchor_on: values.anchorOn,
    ends_on: values.endsOn || null,
    days_of_month: daysOfMonth(values),
  }
}

export function toCreateRecurrenceBody(values: RecurrenceFormValues, currency: string): CreateRecurrenceBody {
  return common(values, currency)
}

export function toUpdateRecurrenceBody(values: RecurrenceFormValues, currency: string): UpdateRecurrenceBody {
  return { ...common(values, currency), is_active: values.isActive }
}

/** Accounts a template can use: active ones (the edited template keeps its own). */
export function templateAccounts(accounts: Account[], keep: number[] = []): Account[] {
  return accounts.filter((account) => !account.is_archived || keep.includes(account.id))
}
