import type { BudgetHalf, BudgetLineStatus, BudgetStatus, CategoryGroup, LineBehavior, UnbudgetedCategory } from '@/shared/api/types'
import { formatDayMonth } from '@/shared/lib/dates'
import { BASE_CURRENCY, formatMoney, formatShort, type Minor, toMinor } from '@/shared/lib/money'
import { groupColor } from '@/features/categories/model/categories'
import { daysLeft, periodLabel } from './period'

const m = (value: string): Minor => toMinor(value, BASE_CURRENCY)

const plural = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`

/** The lines over their limit. */
export function overLines(status: Pick<BudgetStatus, 'lines'>): BudgetLineStatus[] {
  return status.lines.filter((line) => line.over_by !== null)
}

/**
 * Presupuestos headline: how many lines are over; else, when unbudgeted spending pushes the
 * total past the budget, by how much; else that everything is within budget.
 */
export function budgetTitle(status: BudgetStatus): string {
  if (!status.has_budget) return 'Aún no tienes presupuesto'
  const over = overLines(status).length
  if (over) return plural(over, 'presupuesto excedido', 'presupuestos excedidos')
  const excess = m(status.totals.spent) - m(status.totals.budget)
  return excess > 0n ? `Vas ${formatMoney(excess)} por encima del presupuesto` : 'Todo dentro del presupuesto'
}

/** "Noviembre · gastado $ 2.600.000 de $ 4.900.000 · faltan 24 días" */
export function budgetSub(status: BudgetStatus, today: string): string {
  const { period, totals } = status
  const parts = [periodLabel(period.starts_on, period.ends_on)]
  parts.push(
    status.has_budget
      ? `gastado ${formatMoney(m(totals.spent))} de ${formatMoney(m(totals.budget))}`
      : `gastado ${formatMoney(m(totals.spent))}`,
  )
  if (period.ends_on < today) parts.push('periodo cerrado')
  else {
    const left = daysLeft(status)
    parts.push(left === 0 ? 'último día' : `faltan ${plural(left, 'día', 'días')}`)
  }
  return parts.join(' · ')
}

/** Share of the budget spent, as a rounded percentage. */
export function spentPercent(status: BudgetStatus): number {
  const budget = m(status.totals.budget)
  if (budget <= 0n) return 0
  return Math.round((Number(m(status.totals.spent)) / Number(budget)) * 100)
}

/** "Excedido en $ 50.000 · 13 %" */
export function overText(line: Pick<BudgetLineStatus, 'over_by' | 'over_percent'>): string | null {
  if (line.over_by === null) return null
  const percent = line.over_percent !== null ? ` · ${line.over_percent} %` : ''
  return `Excedido en ${formatMoney(m(line.over_by))}${percent}`
}

const ratio = (part: Minor, whole: Minor) => (whole > 0n ? Math.max(0, Math.min(1, Number(part) / Number(whole))) : 0)

export function spentRatio(line: Pick<BudgetLineStatus, 'spent' | 'limit'>): number {
  const limit = m(line.limit)
  return limit > 0n ? ratio(m(line.spent), limit) : m(line.spent) > 0n ? 1 : 0
}

/** Where today's pace sits on a variable line (limit × d ÷ D), 0..1; null for fixed lines. */
export function paceRatio(line: Pick<BudgetLineStatus, 'pace_today' | 'limit'>): number | null {
  return line.pace_today === null ? null : ratio(m(line.pace_today), m(line.limit))
}

/** "Fondo de mercado · disponible $ 250.000" (a negative available reads "−$ 50.000"). */
export function fundText(line: Pick<BudgetLineStatus, 'fund'>): string | null {
  if (!line.fund) return null
  const available = m(line.fund.available)
  return `${line.fund.name} · disponible ${available < 0n ? '−' : ''}${formatMoney(available)}`
}

/** "Incluye $ 30.000 que sobraron" / "Descuenta $ 20.000 de exceso" for a rollover line. */
export function carryText(line: Pick<BudgetLineStatus, 'carry'>): string | null {
  const carry = m(line.carry)
  if (carry === 0n) return null
  return carry > 0n
    ? `Incluye ${formatMoney(carry)} que sobraron del periodo anterior`
    : `Descuenta ${formatMoney(carry)} de exceso del periodo anterior`
}

export interface LineGroup {
  id: number
  name: string
  color: string
  spent: Minor
  limit: Minor
  lines: BudgetLineStatus[]
}

interface GroupInfo {
  name: string
  color: string
  order: number
  childOrder: Map<number, number>
}

function groupInfo(groups: CategoryGroup[]): Map<number, GroupInfo> {
  return new Map(
    groups.map((group, index) => [
      group.id,
      {
        name: group.name,
        color: groupColor(group),
        order: group.sort_order * 1000 + index,
        childOrder: new Map(group.children.map((child, childIndex) => [child.id, child.sort_order * 1000 + childIndex])),
      },
    ]),
  )
}

const groupIdOf = (item: { category_id: number; parent_id: number | null }) => item.parent_id ?? item.category_id

/** The lines by category group (each group a metro line), in the category tree's order. */
export function lineGroups(lines: BudgetLineStatus[], groups: CategoryGroup[]): LineGroup[] {
  const info = groupInfo(groups)
  const byGroup = new Map<number, LineGroup>()
  for (const line of lines) {
    const id = groupIdOf(line)
    const meta = info.get(id)
    const group = byGroup.get(id) ?? {
      id,
      name: meta?.name ?? line.name,
      color: meta?.color ?? groupColor({ id, name: line.name, color: null }),
      spent: 0n,
      limit: 0n,
      lines: [],
    }
    group.spent += m(line.spent)
    group.limit += m(line.limit)
    group.lines.push(line)
    byGroup.set(id, group)
  }
  const orderOf = (id: number) => info.get(id)?.order ?? Number.MAX_SAFE_INTEGER
  for (const group of byGroup.values()) {
    const children = info.get(group.id)?.childOrder
    group.lines.sort((a, b) =>
      a.is_group !== b.is_group
        ? a.is_group
          ? -1
          : 1
        : (children?.get(a.category_id) ?? 0) - (children?.get(b.category_id) ?? 0),
    )
  }
  return [...byGroup.values()].sort((a, b) => orderOf(a.id) - orderOf(b.id))
}

export interface SpendSegment {
  id: number
  name: string
  color: string
  spent: Minor
}

/** Everything spent this period per category group (budgeted or not), for the stacked bar. */
export function spendingByGroup(status: BudgetStatus, groups: CategoryGroup[]): SpendSegment[] {
  const info = groupInfo(groups)
  const spent = new Map<number, Minor>()
  const add = (id: number, amount: Minor) => spent.set(id, (spent.get(id) ?? 0n) + amount)
  status.lines.forEach((line) => add(groupIdOf(line), m(line.spent)))
  status.unbudgeted.categories.forEach((item) => add(groupIdOf(item), m(item.spent)))
  return [...spent.entries()]
    .filter(([, amount]) => amount > 0n)
    .map(([id, amount]) => ({
      id,
      name: info.get(id)?.name ?? '',
      color: info.get(id)?.color ?? groupColor({ id, name: '', color: null }),
      spent: amount,
    }))
    .sort((a, b) => (info.get(a.id)?.order ?? 0) - (info.get(b.id)?.order ?? 0))
}

/** The scale of the stacked bar: the larger of the budget and what was spent. */
export function barScale(status: BudgetStatus): Minor {
  const budget = m(status.totals.budget)
  const spent = m(status.totals.spent)
  return budget > spent ? budget : spent
}

/** Where the planned pace for today sits on the stacked bar, 0..1. */
export function plannedRatio(status: BudgetStatus): number {
  return ratio(m(status.totals.planned_today), barScale(status))
}

export interface HalfView {
  label: string
  planned: Minor
  spent: Minor
  over: boolean
  current: boolean
}

/** The two fortnights of the period (days 1–15 and 16–end), with today's one marked. */
export function halfViews(halves: BudgetHalf[], today: string): HalfView[] {
  return halves.map((half) => ({
    label: `${formatDayMonth(half.starts_on)} – ${formatDayMonth(half.ends_on)}`,
    planned: m(half.planned),
    spent: m(half.spent),
    over: m(half.spent) > m(half.planned),
    current: half.starts_on <= today && today <= half.ends_on,
  }))
}

/** "Crear presupuesto de 150 mil" */
export function suggestionLabel(item: Pick<UnbudgetedCategory, 'suggested_amount'>): string {
  return `Crear presupuesto de ${formatShort(m(item.suggested_amount))}`
}

export const BEHAVIOR_LABELS: Record<LineBehavior, string> = { fixed: 'Fijo', variable: 'Variable' }
