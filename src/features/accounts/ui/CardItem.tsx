import type { Account, CardStatement } from '@/shared/api/types'
import { formatMoney, formatShort, toMinor } from '@/shared/lib/money'
import { Button } from '@/shared/ui/atoms/Button'
import { Track } from '@/shared/ui/atoms/Track'
import { accountColor, cardDaysLabel } from '../model/accounts'
import { cardDebt, cardUsage, statementView } from '../model/cards'
import { AccountRow } from './AccountRow'
import styles from './Accounts.module.css'

interface CardItemProps {
  account: Account
  /** The estimated statement (amount due, due date and current cycle), when known. */
  statement?: CardStatement
  onPay?: (account: Account) => void
}

/**
 * A credit card: debt, usage of the limit, available credit, next payment and the pay shortcut
 * (only while the card owes something).
 */
export function CardItem({ account, statement, onPay }: CardItemProps) {
  const view = statement ? statementView(statement) : null
  const pay = onPay && cardDebt(account) > 0n ? onPay : undefined
  const limit = account.credit_limit ? toMinor(account.credit_limit, account.currency) : null
  const available = account.available_credit ? toMinor(account.available_credit, account.currency) : null
  return (
    <div className={styles.card}>
      <AccountRow account={account} meta={cardDaysLabel(account)} />
      {limit !== null ? (
        <>
          <Track ratio={cardUsage(account)} color={accountColor(account)} label={`Uso del cupo de ${account.name}`} />
          <div className={styles.cardFigures}>
            <span>
              Disponible <b>{available !== null ? formatMoney(available, account.currency) : '—'}</b>
            </span>
            <span className="muted">Cupo {formatShort(limit, account.currency)}</span>
          </div>
        </>
      ) : (
        <div className={styles.cardFigures}>
          <span className="muted">Sin cupo registrado</span>
        </div>
      )}
      {view || pay ? (
        <div className={styles.cardFoot}>
          {view ? <StatementLines headline={view.headline} estimated={view.estimated} cycle={view.cycle} /> : null}
          {pay ? (
            <Button
              size="sm"
              className={styles.cardPay}
              aria-label={`Pagar ${account.name}`}
              onClick={() => pay(account)}
            >
              Pagar
            </Button>
          ) : null}
        </div>
      ) : null}
    </div>
  )
}

/** "Próximo pago $ 1.300.000 · 5 dic (estimado)" and the current cycle. */
export function StatementLines({ headline, estimated, cycle }: { headline: string; estimated: boolean; cycle: string | null }) {
  return (
    <>
      <p className={styles.statement}>
        <b>{headline}</b>
        {estimated ? <span className="muted"> (estimado)</span> : null}
      </p>
      {cycle ? <p className={styles.statementCycle}>{cycle}</p> : null}
    </>
  )
}
