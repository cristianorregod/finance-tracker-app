import type { Account } from '@/shared/api/types'
import { formatMoney, formatShort, toMinor } from '@/shared/lib/money'
import { Button } from '@/shared/ui/atoms/Button'
import { Track } from '@/shared/ui/atoms/Track'
import { accountColor, cardDaysLabel } from '../model/accounts'
import { cardUsage } from '../model/cards'
import { AccountRow } from './AccountRow'
import styles from './Accounts.module.css'

interface CardItemProps {
  account: Account
  onPay?: (account: Account) => void
}

/** A credit card: debt, usage of the limit, available credit and the pay shortcut. */
export function CardItem({ account, onPay }: CardItemProps) {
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
      {onPay ? (
        <Button size="sm" onClick={() => onPay(account)}>
          Pagar tarjeta
        </Button>
      ) : null}
    </div>
  )
}
