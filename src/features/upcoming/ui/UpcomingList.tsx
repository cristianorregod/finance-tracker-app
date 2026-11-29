import type { UpcomingItem } from '@/shared/api/types'
import { cx } from '@/shared/lib/cx'
import { Button } from '@/shared/ui/atoms/Button'
import type { UpcomingRow } from '../model/upcoming'
import styles from './Upcoming.module.css'

export interface UpcomingEntry {
  item: UpcomingItem
  row: UpcomingRow
}

interface UpcomingListProps {
  entries: UpcomingEntry[]
  onPayCard?: (cardId: number) => void
}

/** Upcoming payments by date; card payments open the prefilled payment. */
export function UpcomingList({ entries, onPayCard }: UpcomingListProps) {
  return (
    <div>
      {entries.map(({ item, row }) => {
        return (
          <div
            key={row.key}
            role="group"
            aria-label={`${row.title}, ${row.day} ${row.month}`}
            className={cx(styles.row, row.overdue && styles.overdue)}
          >
            <span className={styles.date} aria-hidden="true">
              <b>{row.day}</b>
              {row.month}
            </span>
            <span className={styles.main}>
              <span className={styles.title}>{row.title}</span>
              <span className={cx(styles.meta, row.overdue && styles.late)}>{row.meta}</span>
              {row.match ? <span className={styles.match}>{row.match}</span> : null}
            </span>
            <span className={cx(styles.amount, row.income && 'pos')}>{row.amount}</span>
            {item.type === 'card_payment' && onPayCard ? (
              <div className={styles.actions}>
                <Button size="sm" onClick={() => onPayCard(item.account_id)}>
                  Pagar
                </Button>
              </div>
            ) : null}
          </div>
        )
      })}
    </div>
  )
}
