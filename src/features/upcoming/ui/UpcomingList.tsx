import type { UpcomingItem } from '@/shared/api/types'
import { cx } from '@/shared/lib/cx'
import { Button, LinkButton } from '@/shared/ui/atoms/Button'
import { isRecurrence, type RecurrenceItem, type UpcomingRow } from '../model/upcoming'
import styles from './Upcoming.module.css'

export interface UpcomingEntry {
  item: UpcomingItem
  row: UpcomingRow
}

interface UpcomingListProps {
  entries: UpcomingEntry[]
  isBusy: (item: RecurrenceItem) => boolean
  onOpen: (item: RecurrenceItem) => void
  onConfirm: (item: RecurrenceItem) => void
  onLink: (item: RecurrenceItem) => void
  onSkip: (item: RecurrenceItem) => void
  onPayCard?: (cardId: number) => void
}

/** Upcoming payments by date: one tap records, links or skips a recurrence; cards open the payment. */
export function UpcomingList({ entries, isBusy, onOpen, onConfirm, onLink, onSkip, onPayCard }: UpcomingListProps) {
  return (
    <div>
      {entries.map(({ item, row }) => {
        const recurrence = isRecurrence(item) ? item : null
        const busy = recurrence ? isBusy(recurrence) : false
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
              {recurrence ? (
                <button type="button" className={styles.title} onClick={() => onOpen(recurrence)}>
                  {row.title}
                </button>
              ) : (
                <span className={styles.title}>{row.title}</span>
              )}
              <span className={cx(styles.meta, row.overdue && styles.late)}>{row.meta}</span>
              {row.match ? <span className={styles.match}>{row.match}</span> : null}
            </span>
            <span className={cx(styles.amount, row.income && 'pos')}>{row.amount}</span>
            <div className={styles.actions}>
              {recurrence ? (
                <>
                  {recurrence.match ? (
                    <Button size="sm" variant="primary" disabled={busy} onClick={() => onLink(recurrence)}>
                      Es este
                    </Button>
                  ) : null}
                  <Button
                    size="sm"
                    variant={recurrence.match ? 'default' : 'primary'}
                    disabled={busy}
                    onClick={() => onConfirm(recurrence)}
                  >
                    Confirmar
                  </Button>
                  <LinkButton disabled={busy} onClick={() => onSkip(recurrence)}>
                    Omitir
                  </LinkButton>
                </>
              ) : onPayCard ? (
                <Button size="sm" onClick={() => onPayCard(item.account_id)}>
                  Pagar
                </Button>
              ) : null}
            </div>
          </div>
        )
      })}
    </div>
  )
}
