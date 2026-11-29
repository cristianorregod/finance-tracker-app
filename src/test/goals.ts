/** The goal figures the API computes, for the in-memory db (see docs/design §3 Metas). */
import type { Goal, GoalState } from '@/shared/api/types'
import { parseISODate } from '@/shared/lib/dates'
import { toDecimalString, toMinor } from '@/shared/lib/money'
import { db } from './db'

export interface StoredGoal {
  id: number
  name: string
  account_id: number
  target_amount: string
  target_date: string | null
  is_archived: boolean
}

export function computeGoal(goal: StoredGoal): Goal {
  const account = db.accounts.find((item) => item.id === goal.account_id)
  const currency = account?.currency ?? 'COP'
  const saved = toMinor(account?.balance ?? '0', currency)
  const target = toMinor(goal.target_amount, currency)
  const remaining = target > saved ? target - saved : 0n
  const today = parseISODate(db.today)
  let monthsLeft: number | null = null
  if (goal.target_date) {
    const date = parseISODate(goal.target_date)
    monthsLeft = Math.max(1, (date.year - today.year) * 12 + date.month - today.month)
  }
  const unit = 100n
  const suggested =
    monthsLeft === null ? null : remaining <= 0n ? 0n : ((remaining / BigInt(monthsLeft) + unit - 1n) / unit) * unit
  const monthPrefix = db.today.slice(0, 8)
  let contributed = 0n
  for (const transaction of db.transactions) {
    if (transaction.kind !== 'transfer' || !transaction.occurred_on.startsWith(monthPrefix)) continue
    for (const entry of transaction.entries) {
      if (entry.account_id === goal.account_id) contributed += toMinor(entry.amount, currency)
    }
  }
  const status: GoalState =
    saved >= target ? 'reached' : goal.target_date && goal.target_date < db.today ? 'overdue' : 'in_progress'
  const progress = saved <= 0n ? 0 : Math.min(100, Number((saved * 100n) / target))
  return {
    ...goal,
    account_name: account?.name ?? 'Cuenta',
    currency,
    saved: toDecimalString(saved, currency),
    progress_percent: progress,
    remaining: toDecimalString(remaining, currency),
    months_left: monthsLeft,
    suggested_monthly: suggested === null ? null : toDecimalString(suggested, currency),
    contributed_this_period: toDecimalString(contributed, currency),
    status,
  }
}

export function goalList(includeArchived: boolean) {
  const goals = db.goals.filter((goal) => includeArchived || !goal.is_archived).map(computeGoal)
  const total = goals.reduce((sum, goal) => sum + toMinor(goal.saved, goal.currency), 0n)
  return {
    currency: 'COP',
    total_saved: goals.every((goal) => goal.currency === 'COP') ? toDecimalString(total) : null,
    period: { starts_on: `${db.today.slice(0, 8)}01`, ends_on: db.today },
    goals,
  }
}
