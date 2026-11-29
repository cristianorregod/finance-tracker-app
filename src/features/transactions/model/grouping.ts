import type { Transaction } from '@/shared/api/types'
import type { ISODate } from '@/shared/lib/dates'
import { BASE_CURRENCY, type Minor, toMinor } from '@/shared/lib/money'

/** One row of a movement list: a single movement or a split purchase (same group_id). */
export interface MovementItem {
  key: string
  date: ISODate
  members: Transaction[]
}

/**
 * Collapse split purchases into one item. Members of a group share their date and are
 * listed together by the API (date desc, id desc), so the first member marks the position.
 */
export function mergeGroups(transactions: Transaction[]): MovementItem[] {
  const items: MovementItem[] = []
  const byGroup = new Map<string, MovementItem>()
  for (const transaction of transactions) {
    const group = transaction.group_id
    if (group) {
      const existing = byGroup.get(group)
      if (existing) {
        existing.members.push(transaction)
        continue
      }
      const item = { key: `g:${group}`, date: transaction.occurred_on, members: [transaction] }
      byGroup.set(group, item)
      items.push(item)
    } else {
      items.push({ key: `t:${transaction.id}`, date: transaction.occurred_on, members: [transaction] })
    }
  }
  for (const item of items) item.members.sort((a, b) => a.id - b.id)
  return items
}

/** Spending of a movement in the base currency: expenses add, refunds subtract, the rest is 0. */
export function spendingOf(transaction: Transaction): Minor {
  const entry = transaction.entries[0]
  if (!entry) return 0n
  const base = toMinor(entry.amount_base, BASE_CURRENCY)
  const magnitude = base < 0n ? -base : base
  if (transaction.kind === 'expense') return magnitude
  if (transaction.kind === 'refund') return -magnitude
  return 0n
}

export interface MovementDay {
  date: ISODate
  items: MovementItem[]
  /** Net spending of the day in the base currency. */
  spending: Minor
}

export function groupByDay(items: MovementItem[]): MovementDay[] {
  const days: MovementDay[] = []
  for (const item of items) {
    let day = days[days.length - 1]
    if (!day || day.date !== item.date) {
      day = { date: item.date, items: [], spending: 0n }
      days.push(day)
    }
    day.items.push(item)
    day.spending += item.members.reduce((sum, member) => sum + spendingOf(member), 0n)
  }
  return days
}
