import type { Account, FundReportItem } from '@/shared/api/types'
import { formatMoney, type Minor } from '@/shared/lib/money'
import { Button } from '@/shared/ui/atoms/Button'
import { fundFigures, overpaidText, showsPayable, statementPayables } from '../model/funds'
import { AccountRow } from './AccountRow'
import styles from './Accounts.module.css'

const signed = (value: Minor) => `${value < 0n ? '−' : ''}${formatMoney(value)}`

interface FundFiguresProps {
  item: FundReportItem
  /** Pay a card's statement from this fund (prefilled with the fund's share). */
  onPayCard?: (cardId: number, fundId: number) => void
}

/** Available money, what the fund owes to cards and each card's share of the last statement. */
export function FundFiguresBlock({ item, onPayCard }: FundFiguresProps) {
  const figures = fundFigures(item)
  if (!figures) return <p className={styles.panelNote}>Sin categorías: el fondo solo muestra su saldo.</p>
  const warning = overpaidText(figures)
  return (
    <div>
      <dl className={styles.figureList}>
        <div>
          <dt>Disponible</dt>
          <dd>{signed(figures.available)}</dd>
        </div>
        {showsPayable(figures) ? (
          <div>
            <dt>Por pagar a tarjetas</dt>
            <dd className={figures.overpaid ? 'neg' : undefined}>{signed(figures.payable)}</dd>
          </div>
        ) : null}
      </dl>
      {warning ? (
        <p className={styles.warning} role="note">
          {warning}
        </p>
      ) : null}
      {statementPayables(item).map((row) => (
        <div key={row.card.account_id} className={styles.payable}>
          <span>
            {row.card.name} · por pagar del extracto <b>{signed(row.amount)}</b>
            <small>{row.label}</small>
          </span>
          {onPayCard && row.amount > 0n ? (
            <Button
              size="sm"
              aria-label={`Pagar ${row.card.name} desde ${item.name}`}
              onClick={() => onPayCard(row.card.account_id, item.account_id)}
            >
              Pagar
            </Button>
          ) : null}
        </div>
      ))}
    </div>
  )
}

interface FundItemProps {
  account: Account
  item?: FundReportItem
  onPayCard?: (cardId: number, fundId: number) => void
}

/** A fund on Cuentas: its balance and, when it covers categories, its available money. */
export function FundItem({ account, item, onPayCard }: FundItemProps) {
  return (
    <div className={styles.card}>
      <AccountRow account={account} />
      {item ? <FundFiguresBlock item={item} onPayCard={onPayCard} /> : null}
    </div>
  )
}
