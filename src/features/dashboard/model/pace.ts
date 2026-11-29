import type { BudgetStatus, PlannedDay } from '@/shared/api/types'
import { BASE_CURRENCY, formatMoney, formatShort, type Minor, toMinor } from '@/shared/lib/money'
import { overLines } from '@/features/budgets/model/budget'
import { daysLeft, periodLabel } from '@/features/budgets/model/period'

export interface Kpi {
  label: string
  value: string
  note: string
  bad?: boolean
}

const m = (value: string): Minor => toMinor(value, BASE_CURRENCY)
const THOUSAND = 100_000n // $ 1.000 in minor units

/** "Vas $ 220.000 por encima del ritmo" (rounded to thousands), or "justo al ritmo". */
export function paceHeadline(status: Pick<BudgetStatus, 'totals'>): string {
  const diff = m(status.totals.pace_diff)
  const absolute = diff < 0n ? -diff : diff
  if (status.totals.pace_status === 'on_pace' || absolute < THOUSAND) return 'Vas justo al ritmo del presupuesto'
  const rounded = ((absolute + THOUSAND / 2n) / THOUSAND) * THOUSAND
  return `Vas ${formatMoney(rounded)} ${diff > 0n ? 'por encima' : 'por debajo'} del ritmo`
}

/** "25 nov – 24 dic · día 6 de 30. El ritmo cuenta los gastos fijos en los primeros 10 días." */
export function paceSub(status: Pick<BudgetStatus, 'period'>, rampDays: number | undefined): string {
  const { period } = status
  const base = `${periodLabel(period.starts_on, period.ends_on)} · día ${period.day} de ${period.days}.`
  if (!rampDays) return base
  return `${base} El ritmo cuenta los gastos fijos en los primeros ${Math.min(rampDays, period.days)} días.`
}

const plural = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`

/** Inicio's figures with a budget: spent, available or over, unbudgeted and lines over. */
export function budgetKpis(status: BudgetStatus): Kpi[] {
  const remaining = m(status.totals.remaining)
  const over = overLines(status)
  const left = daysLeft(status)
  return [
    { label: 'Gastado', value: formatShort(m(status.totals.spent)), note: `de ${formatShort(m(status.totals.budget))} presupuestados` },
    {
      label: remaining < 0n ? 'Excedido' : 'Disponible',
      value: formatShort(remaining < 0n ? -remaining : remaining),
      note: left === 0 ? 'último día' : `para ${plural(left, 'día', 'días')}`,
      bad: remaining < 0n,
    },
    {
      label: 'Sin presupuestar',
      value: formatShort(m(status.unbudgeted.total)),
      note: plural(status.unbudgeted.categories.length, 'categoría', 'categorías'),
    },
    {
      label: 'Excedidos',
      value: String(over.length),
      note: over.map((line) => line.name).join(', ') || 'ninguno',
      bad: over.length > 0,
    },
  ]
}

/** The planned pace as a series: index d = planned through day d (index 0 is 0). */
export function plannedSeries(days: PlannedDay[]): Minor[] {
  return [0n, ...days.map((day) => m(day.planned))]
}
