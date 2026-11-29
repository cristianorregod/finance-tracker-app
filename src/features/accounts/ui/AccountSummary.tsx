import type { Account, CardStatement } from '@/shared/api/types'
import { formatDayMonth, todayISO } from '@/shared/lib/dates'
import { BASE_CURRENCY, formatMoney, formatSigned, toMinor } from '@/shared/lib/money'
import { Button } from '@/shared/ui/atoms/Button'
import { Pill } from '@/shared/ui/atoms/Pill'
import { Track } from '@/shared/ui/atoms/Track'
import { KeyValue } from '@/shared/ui/molecules/KeyValue'
import { Panel } from '@/shared/ui/molecules/Panel'
import { accountColor, accountMeta, balanceOf, baseBalanceOf, isCard } from '../model/accounts'
import { cardUsage, nextMonthlyDate } from '../model/cards'
import styles from './Accounts.module.css'

interface AccountSummaryProps {
  account: Account
  /** A card's estimated statement, when known. */
  statement?: CardStatement
  onEdit: () => void
  onToggleArchived: () => void
  archiving: boolean
  onPay?: () => void
  /** Opens "Conciliar saldo" (absent on archived accounts, which take no new movements). */
  onReconcile?: () => void
}

export function AccountSummary({
  account,
  statement,
  onEdit,
  onToggleArchived,
  archiving,
  onPay,
  onReconcile,
}: AccountSummaryProps) {
  const base = baseBalanceOf(account)
  const card = isCard(account)
  const limit = account.credit_limit ? toMinor(account.credit_limit, account.currency) : null
  const available = account.available_credit ? toMinor(account.available_credit, account.currency) : null

  return (
    <Panel>
      <div className={styles.summary}>
        <span className="muted">
          {accountMeta(account)} {account.is_archived ? <Pill>Archivada</Pill> : null}
        </span>
        <span className={styles.big}>{formatSigned(balanceOf(account), account.currency)}</span>
        {account.currency !== BASE_CURRENCY && base !== null ? (
          <span className="muted small">≈ {formatMoney(base, BASE_CURRENCY)} con la TRM más reciente</span>
        ) : null}
        {!account.include_in_net_worth ? <span className="muted small">No suma al patrimonio</span> : null}
      </div>
      {card ? (
        <>
          {limit !== null ? (
            <Track ratio={cardUsage(account)} color={accountColor(account)} label="Uso del cupo" />
          ) : null}
          <div className={styles.cardKv}>
            {limit !== null ? <KeyValue label="Cupo">{formatMoney(limit, account.currency)}</KeyValue> : null}
            {available !== null ? (
              <KeyValue label="Disponible">{formatMoney(available, account.currency)}</KeyValue>
            ) : null}
            {account.statement_day ? <KeyValue label="Día de corte">{account.statement_day}</KeyValue> : null}
            {statement?.statement_on && statement.due_on ? (
              <>
                <KeyValue label="Próximo pago (estimado)">
                  {formatMoney(toMinor(statement.amount_due, statement.currency), statement.currency)} ·{' '}
                  {formatDayMonth(statement.due_on)}
                </KeyValue>
                <KeyValue label={`Saldo al corte del ${formatDayMonth(statement.statement_on)}`}>
                  {formatSigned(toMinor(statement.statement_balance ?? '0', statement.currency), statement.currency)}
                </KeyValue>
                <KeyValue label="Abonos desde el corte">
                  {formatMoney(toMinor(statement.payments_since_statement ?? '0', statement.currency), statement.currency)}
                </KeyValue>
                <KeyValue label="Ciclo en curso">
                  {formatMoney(toMinor(statement.current_cycle ?? '0', statement.currency), statement.currency)}
                </KeyValue>
              </>
            ) : account.payment_due_day ? (
              <KeyValue label="Próximo pago">
                {formatDayMonth(nextMonthlyDate(todayISO(), account.payment_due_day))}
              </KeyValue>
            ) : null}
          </div>
          {statement?.statement_on ? (
            <p className={styles.panelNote}>
              Estimado: el banco puede aplicar las compras en otra fecha que la de registro.
            </p>
          ) : null}
        </>
      ) : null}
      <div className={styles.actions}>
        {onPay && card ? (
          <Button size="sm" variant="primary" onClick={onPay}>
            Pagar tarjeta
          </Button>
        ) : null}
        {onReconcile ? (
          <Button size="sm" onClick={onReconcile}>
            Conciliar saldo
          </Button>
        ) : null}
        <Button size="sm" onClick={onEdit}>
          Editar
        </Button>
        <Button size="sm" onClick={onToggleArchived} disabled={archiving}>
          {account.is_archived ? 'Desarchivar' : 'Archivar'}
        </Button>
      </div>
    </Panel>
  )
}
