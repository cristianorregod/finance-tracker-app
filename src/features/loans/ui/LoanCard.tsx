import type { Loan } from '@/shared/api/types'
import { cx } from '@/shared/lib/cx'
import { Button } from '@/shared/ui/atoms/Button'
import { Panel } from '@/shared/ui/molecules/Panel'
import { installmentRows, loanView } from '../model/loans'
import styles from './Loans.module.css'

interface LoanCardProps {
  loan: Loan
  /** The paying account's name, when there is one. */
  accountName?: string
  onEdit?: () => void
}

/** A loan as rows of installment dots (one row per year), with paid, left and the last one. */
export function LoanCard({ loan, accountName, onEdit }: LoanCardProps) {
  const view = loanView(loan)
  return (
    <Panel
      aria-label={loan.name}
      title={loan.name}
      aside={
        <span className={styles.figure}>
          {view.installment}
          <small>por mes</small>
        </span>
      }
    >
      <div className={styles.dots} role="img" aria-label={`${loan.paid} de ${loan.installments_total} cuotas pagadas`}>
        {installmentRows(loan).map((row, index) => (
          <div key={index} className={styles.row}>
            {row.map((state, k) => (
              <i key={k} className={cx(state === 'paid' && styles.paid, state === 'next' && styles.next)} />
            ))}
          </div>
        ))}
      </div>
      <div className={styles.figures}>
        <div>
          <b>{loan.paid}</b>
          <span>pagadas</span>
        </div>
        <div>
          <b>{loan.remaining}</b>
          <span>faltan</span>
        </div>
        <div>
          <b>{view.last}</b>
          <span>última cuota</span>
        </div>
      </div>
      {view.warning ? (
        <p className={styles.warning} role="note">
          {view.warning}
        </p>
      ) : null}
      {view.check ? <p className={styles.check}>{view.check}</p> : null}
      <p className={styles.note}>
        {view.next}. {view.pending}. {loan.category_name}
        {accountName ? ` · ${accountName}` : ''}.
      </p>
      {onEdit ? (
        <div className={styles.actions}>
          <Button size="sm" onClick={onEdit} aria-label={`Editar ${loan.name}`}>
            Editar
          </Button>
        </div>
      ) : null}
    </Panel>
  )
}
