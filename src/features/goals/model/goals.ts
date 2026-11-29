import type { Account, CreateGoalBody, Goal, GoalList, GoalState, UpdateGoalBody } from '@/shared/api/types'
import { formatMonthYear, isISODate } from '@/shared/lib/dates'
import { formatAmountInput, formatMoney, type Minor, parseAmount, toDecimalString, toMinor } from '@/shared/lib/money'

const plural = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`

/** "$ 3.500.000 ahorrados en metas" */
export function goalsTitle(list: GoalList): string {
  if (list.goals.length === 0) return 'Metas'
  if (list.total_saved === null) return plural(list.goals.length, 'meta', 'metas')
  return `${formatMoney(toMinor(list.total_saved, list.currency), list.currency)} ahorrados en metas`
}

export function goalsSub(list: GoalList): string {
  const foreign = list.goals.some((goal) => goal.currency !== list.currency)
  return `${plural(list.goals.length, 'meta', 'metas')}${foreign ? ' · las de otra moneda se valoran a la tasa de hoy' : ''}`
}

export const STATIONS = [25, 50, 75, 100] as const

const STATUS_LABELS: Record<GoalState, string | null> = { reached: 'Cumplida', overdue: 'Vencida', in_progress: null }

export interface GoalView {
  percent: number
  saved: string
  target: string
  /** "$ 500.000 al mes", "Meta cumplida" or a note when there is no date. */
  suggested: string
  /** "Este periodo aportaste $ 500.000 de $ 500.000" */
  contributed: string
  status: string | null
  /** "Hasta dic 2027 · saldo de Ahorro hijo" */
  note: string
}

export function goalView(goal: Goal): GoalView {
  const money = (value: string) => formatMoney(toMinor(value, goal.currency), goal.currency)
  const contributed = money(goal.contributed_this_period)
  return {
    percent: Math.max(0, Math.min(100, goal.progress_percent)),
    saved: money(goal.saved),
    target: money(goal.target_amount),
    suggested:
      goal.status === 'reached'
        ? 'Meta cumplida'
        : goal.suggested_monthly !== null
          ? `${money(goal.suggested_monthly)} al mes`
          : 'Sin fecha, sin aporte sugerido',
    contributed:
      goal.suggested_monthly !== null && goal.status !== 'reached'
        ? `${contributed} de ${money(goal.suggested_monthly)}`
        : contributed,
    status: STATUS_LABELS[goal.status],
    note: `${goal.target_date ? `Hasta ${formatMonthYear(goal.target_date)}` : 'Sin fecha'} · saldo de ${goal.account_name}`,
  }
}

/** Accounts that can hold a goal: active assets without another active goal. */
export function goalAccounts(accounts: Account[], goals: Goal[], editing?: Goal): Account[] {
  const taken = new Set(goals.filter((goal) => goal.id !== editing?.id).map((goal) => goal.account_id))
  return accounts.filter((account) => account.kind === 'asset' && !account.is_archived && !taken.has(account.id))
}

export interface GoalFormValues {
  name: string
  accountId: string
  targetAmount: string
  targetDate: string
}

export type GoalFormErrors = Partial<Record<keyof GoalFormValues, string>>

export const MAX_GOAL_NAME = 60

export function emptyGoalForm(accountId?: number): GoalFormValues {
  return { name: '', accountId: accountId ? String(accountId) : '', targetAmount: '', targetDate: '' }
}

export function goalFormFrom(goal: Goal): GoalFormValues {
  return {
    name: goal.name,
    accountId: String(goal.account_id),
    targetAmount: formatAmountInput(toMinor(goal.target_amount, goal.currency), goal.currency),
    targetDate: goal.target_date ?? '',
  }
}

function targetOf(values: GoalFormValues, currency: string): Minor | null {
  return parseAmount(values.targetAmount, currency)
}

export function validateGoalForm(values: GoalFormValues, currency: string): GoalFormErrors {
  const errors: GoalFormErrors = {}
  const name = values.name.trim()
  if (!name) errors.name = 'Escribe un nombre.'
  else if (name.length > MAX_GOAL_NAME) errors.name = `Máximo ${MAX_GOAL_NAME} caracteres.`
  if (!values.accountId) errors.accountId = 'Elige la cuenta que guarda el ahorro.'
  const target = targetOf(values, currency)
  if (target === null || target <= 0n) errors.targetAmount = 'Escribe un monto mayor que cero.'
  if (values.targetDate && !isISODate(values.targetDate)) errors.targetDate = 'Elige una fecha válida.'
  return errors
}

export function toCreateGoalBody(values: GoalFormValues, currency: string): CreateGoalBody {
  return {
    name: values.name.trim(),
    account_id: Number(values.accountId),
    target_amount: toDecimalString(targetOf(values, currency) ?? 0n, currency),
    target_date: values.targetDate || null,
  }
}

export function toUpdateGoalBody(values: GoalFormValues, currency: string): UpdateGoalBody {
  return toCreateGoalBody(values, currency)
}
