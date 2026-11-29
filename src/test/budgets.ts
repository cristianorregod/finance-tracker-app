/**
 * The budget rules of the API, simplified for the in-memory db: periods from the start day
 * (saved periods keep their dates), inheritance from the last saved period, coverage by
 * category or group line, the pace formula and the fortnights. Rollover is not simulated
 * (carry is always 0).
 */
import type { BudgetLine, BudgetStatus, Transaction } from '@/shared/api/types'
import { addDays, addMonths, parseISODate, toISODate } from '@/shared/lib/dates'
import { BASE_CURRENCY, toDecimalString, toMinor } from '@/shared/lib/money'
import { db, type SavedPeriod } from './db'

const UNIT = 100n // minor units per peso
const PACE_TOLERANCE = 1_000n * UNIT
const SUGGESTION_STEP = 50_000n * UNIT

export const EXCLUSIVE_LINES_MESSAGE =
  'A group has either a group line or lines for its categories in a period, never both'

export interface PeriodRange {
  starts_on: string
  ends_on: string
}

function dayNumber(date: string): number {
  const { year, month, day } = parseISODate(date)
  return Date.UTC(year, month - 1, day) / 86_400_000
}

export const daysBetween = (from: string, to: string) => dayNumber(to) - dayNumber(from) + 1

/** The period containing `on`: a saved one, else the natural one for the start day. */
export function periodOn(on: string): PeriodRange & { saved?: SavedPeriod } {
  const saved = db.budgetPeriods.find((period) => period.starts_on <= on && on <= period.ends_on)
  if (saved) return { starts_on: saved.starts_on, ends_on: saved.ends_on, saved }
  const { year, month, day } = parseISODate(on)
  const startDay = db.budgetSettings.start_day
  let start = toISODate(year, month, startDay)
  if (day < startDay) start = addMonths(start, -1)
  return { starts_on: start, ends_on: addDays(addMonths(start, 1), -1) }
}

/** The lines of a period: its own, or those of the last saved period before it. */
export function budgetFor(period: PeriodRange & { saved?: SavedPeriod }) {
  if (period.saved) return { lines: period.saved.lines, inheritedFrom: null, isSaved: true }
  const last = db.budgetPeriods
    .filter((saved) => saved.starts_on < period.starts_on)
    .sort((a, b) => a.starts_on.localeCompare(b.starts_on))
    .at(-1)
  return { lines: last?.lines ?? [], inheritedFrom: last?.starts_on ?? null, isSaved: false }
}

export function parentOf(categoryId: number): number | null {
  for (const group of db.categories) {
    if (group.id === categoryId) return null
    if (group.children.some((child) => child.id === categoryId)) return group.id
  }
  return null
}

export function categoryName(categoryId: number): string {
  for (const group of db.categories) {
    if (group.id === categoryId) return group.name
    const child = group.children.find((c) => c.id === categoryId)
    if (child) return child.name
  }
  return 'Categoría'
}

/** Net spending (expenses − refunds, base currency) of a movement. */
export function spendingOf(transaction: Transaction): bigint {
  const sign = transaction.kind === 'expense' ? 1n : transaction.kind === 'refund' ? -1n : 0n
  if (sign === 0n) return 0n
  const base = toMinor(transaction.entries[0]?.amount_base ?? '0', BASE_CURRENCY)
  return sign * (base < 0n ? -base : base)
}

function spendingIn(from: string, to: string) {
  const byCategory = new Map<number, bigint>()
  const byDay = new Map<string, bigint>()
  for (const transaction of db.transactions) {
    if (transaction.occurred_on < from || transaction.occurred_on > to || transaction.category_id === null) continue
    const amount = spendingOf(transaction)
    if (amount === 0n) continue
    byCategory.set(transaction.category_id, (byCategory.get(transaction.category_id) ?? 0n) + amount)
    byDay.set(transaction.occurred_on, (byDay.get(transaction.occurred_on) ?? 0n) + amount)
  }
  return { byCategory, byDay }
}

/** Daily net spending and its running total, as GET /v1/reports/daily-spending answers. */
export function dailySpending(from: string, to: string) {
  const { byDay } = spendingIn(from, to)
  const days = []
  let cumulative = 0n
  for (let date = from; date <= to; date = addDays(date, 1)) {
    const amount = byDay.get(date) ?? 0n
    cumulative += amount
    days.push({ date, amount: toDecimalString(amount), cumulative: toDecimalString(cumulative) })
  }
  return { currency: BASE_CURRENCY, from, to, total: toDecimalString(cumulative), days }
}

const money = (value: bigint) => toDecimalString(value, BASE_CURRENCY)
const roundUp = (value: bigint, step: bigint) => ((value + step - 1n) / step) * step

export function budgetStatus(on: string): BudgetStatus {
  const period = periodOn(on)
  const budget = budgetFor(period)
  const days = daysBetween(period.starts_on, period.ends_on)
  const day = Math.min(days, Math.max(1, daysBetween(period.starts_on, on)))
  const { byCategory, byDay } = spendingIn(period.starts_on, period.ends_on)
  const lined = new Set(budget.lines.map((line) => line.category_id))

  const byLine = new Map<number, bigint>()
  const unbudgeted = new Map<number, bigint>()
  for (const [categoryId, amount] of byCategory) {
    const parent = parentOf(categoryId)
    const lineId = lined.has(categoryId) ? categoryId : parent !== null && lined.has(parent) ? parent : null
    if (lineId === null) unbudgeted.set(categoryId, (unbudgeted.get(categoryId) ?? 0n) + amount)
    else byLine.set(lineId, (byLine.get(lineId) ?? 0n) + amount)
  }

  const fixed = budget.lines.filter((l) => l.behavior === 'fixed').reduce((s, l) => s + toMinor(l.amount), 0n)
  const variable = budget.lines.filter((l) => l.behavior === 'variable').reduce((s, l) => s + toMinor(l.amount), 0n)
  const ramp = BigInt(Math.min(db.budgetSettings.fixed_ramp_days, days))
  const D = BigInt(days)
  const planned = (through: number) => {
    if (through <= 0) return 0n
    const d = BigInt(Math.min(through, days))
    return (fixed * (d < ramp ? d : ramp)) / ramp + (variable * d) / D
  }
  const spent = [...byCategory.values()].reduce((sum, amount) => sum + amount, 0n)
  const plannedToday = planned(day)
  const diff = spent - plannedToday
  const fundOf = (categoryId: number) => {
    const parent = parentOf(categoryId)
    const fund = db.funds.find(
      (item) =>
        item.available !== null &&
        item.categories.some((link) => link.category_id === categoryId || link.category_id === parent),
    )
    return fund ? { account_id: fund.account_id, name: fund.name, available: fund.available ?? '0' } : null
  }

  const halves = (days <= 15 ? [[1, days]] : [[1, 15], [16, days]]).map(([first = 1, last = days]) => {
    const startsOn = addDays(period.starts_on, first - 1)
    const endsOn = addDays(period.starts_on, last - 1)
    let halfSpent = 0n
    for (const [date, amount] of byDay) if (date >= startsOn && date <= endsOn) halfSpent += amount
    return { starts_on: startsOn, ends_on: endsOn, planned: money(planned(last) - planned(first - 1)), spent: money(halfSpent) }
  })

  const unbudgetedItems = [...unbudgeted.entries()]
    .filter(([, amount]) => amount > 0n)
    .sort((a, b) => (b[1] > a[1] ? 1 : b[1] < a[1] ? -1 : a[0] - b[0]))
  const unbudgetedTotal = [...unbudgeted.values()].reduce((sum, amount) => sum + amount, 0n)
  const total = fixed + variable

  return {
    currency: BASE_CURRENCY,
    on,
    has_budget: budget.lines.length > 0,
    period: {
      starts_on: period.starts_on,
      ends_on: period.ends_on,
      days,
      day,
      is_saved: budget.isSaved,
      inherited_from: budget.inheritedFrom,
    },
    totals: {
      budget: money(total),
      fixed: money(fixed),
      variable: money(variable),
      spent: money(spent),
      unbudgeted: money(unbudgetedTotal),
      remaining: money(total - spent),
      planned_today: money(plannedToday),
      pace_diff: money(diff),
      pace_status: diff > PACE_TOLERANCE ? 'over' : -diff > PACE_TOLERANCE ? 'under' : 'on_pace',
    },
    lines: budget.lines.map((line: BudgetLine) => {
      const limit = toMinor(line.amount)
      const lineSpent = byLine.get(line.category_id) ?? 0n
      const over = lineSpent > limit ? lineSpent - limit : null
      return {
        category_id: line.category_id,
        name: categoryName(line.category_id),
        parent_id: parentOf(line.category_id),
        is_group: db.categories.some((group) => group.id === line.category_id),
        behavior: line.behavior,
        rollover: line.rollover,
        amount: line.amount,
        carry: '0',
        limit: line.amount,
        spent: money(lineSpent),
        remaining: money(limit - lineSpent),
        over_by: over === null ? null : money(over),
        over_percent: over === null || limit <= 0n ? null : Number((over * 200n + limit) / (2n * limit)),
        pace_today: line.behavior === 'variable' ? money((limit * BigInt(day)) / D) : null,
        fund: fundOf(line.category_id),
      }
    }),
    unbudgeted: {
      total: money(unbudgetedTotal),
      categories: unbudgetedItems.map(([categoryId, amount]) => ({
        category_id: categoryId,
        name: categoryName(categoryId),
        parent_id: parentOf(categoryId),
        spent: money(amount),
        suggested_amount: money(roundUp(amount, SUGGESTION_STEP)),
      })),
    },
    halves,
    planned_by_day: Array.from({ length: days }, (_, index) => ({
      date: addDays(period.starts_on, index),
      planned: money(planned(index + 1)),
    })),
  }
}

/** Why a set of lines breaks the rules, or null. */
export function invalidLines(lines: BudgetLine[]): string | null {
  const ids = new Set(lines.map((line) => line.category_id))
  if (ids.size !== lines.length) return 'Each category can have only one line per period'
  for (const line of lines) {
    const parent = parentOf(line.category_id)
    if (parent !== null && ids.has(parent)) return EXCLUSIVE_LINES_MESSAGE
    if (toMinor(line.amount) <= 0n) return 'amount must be greater than zero'
  }
  return null
}

/** Store the lines of the period starting `startsOn` (saving it if it was inherited). */
export function saveLines(period: PeriodRange & { saved?: SavedPeriod }, lines: BudgetLine[]) {
  if (period.saved) period.saved.lines = lines
  else db.budgetPeriods.push({ starts_on: period.starts_on, ends_on: period.ends_on, lines })
  return { starts_on: period.starts_on, ends_on: period.ends_on, is_saved: true, inherited_from: null, lines }
}
