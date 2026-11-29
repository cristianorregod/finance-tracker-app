import type { Goal, GoalList, GoalState } from '@/shared/api/types'
import { formatMonthYear } from '@/shared/lib/dates'
import { formatMoney, toMinor } from '@/shared/lib/money'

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
