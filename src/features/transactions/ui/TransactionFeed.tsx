import type { Transaction } from '@/shared/api/types'
import { formatDay, formatDayWithYear, todayISO } from '@/shared/lib/dates'
import { formatMoney } from '@/shared/lib/money'
import { RowList } from '@/shared/ui/molecules/ListRow'
import { isHidden, useHiddenTransactions } from '../api/queries'
import { groupByDay, mergeGroups, type MovementItem } from '../model/grouping'
import type { Lookups } from '../model/present'
import { TransactionRow } from './TransactionRow'
import styles from './Transactions.module.css'

interface TransactionFeedProps {
  transactions: Transaction[]
  lookups: Lookups
  onOpen: (item: MovementItem) => void
  /** Group the rows under day headers with the day's spending. */
  byDay?: boolean
  limit?: number
}

const MINUS = '−'

/** Movements (split purchases merged), optionally grouped by day. Hides pending deletes. */
export function TransactionFeed({ transactions, lookups, onOpen, byDay = true, limit }: TransactionFeedProps) {
  const hidden = useHiddenTransactions()
  const items = mergeGroups(transactions).filter((item) => !isHidden(item.members, hidden))
  const visible = limit ? items.slice(0, limit) : items
  const thisYear = todayISO().slice(0, 4)

  if (!byDay) {
    return (
      <RowList>
        {visible.map((item) => (
          <TransactionRow key={item.key} item={item} lookups={lookups} onOpen={onOpen} />
        ))}
      </RowList>
    )
  }

  return (
    <>
      {groupByDay(visible).map((day) => (
        <div key={day.date} className={styles.dayGroup}>
          <div className={styles.day}>
            <span>{day.date.startsWith(thisYear) ? formatDay(day.date) : formatDayWithYear(day.date)}</span>
            <span>{day.spending > 0n ? `${MINUS}${formatMoney(day.spending)}` : ''}</span>
          </div>
          <RowList>
            {day.items.map((item) => (
              <TransactionRow key={item.key} item={item} lookups={lookups} onOpen={onOpen} />
            ))}
          </RowList>
        </div>
      ))}
    </>
  )
}
