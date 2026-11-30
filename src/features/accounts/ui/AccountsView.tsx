import { describeError } from '@/shared/api/errors'
import type { Account, CardStatement, ExchangeRate, FundReportItem, NetWorth } from '@/shared/api/types'
import { formatDay } from '@/shared/lib/dates'
import { BASE_CURRENCY, formatMoney, toMinor } from '@/shared/lib/money'
import { Button } from '@/shared/ui/atoms/Button'
import { Icon } from '@/shared/ui/atoms/Icon'
import { InfoPanel } from '@/shared/ui/molecules/InfoPanel'
import { RowList } from '@/shared/ui/molecules/ListRow'
import { PageHeader } from '@/shared/ui/molecules/PageHeader'
import { EmptyState, Panel } from '@/shared/ui/molecules/Panel'
import { groupAccounts } from '../model/accounts'
import { rateToMinor } from '../model/rates'
import { AccountRow } from './AccountRow'
import styles from './Accounts.module.css'
import { CardItem } from './CardItem'
import { FundItem } from './FundItem'
import { NetWorthBars } from './NetWorthBars'

interface AccountsViewProps {
  accounts: Account[]
  archived: Account[]
  netWorth?: NetWorth
  netWorthError: unknown
  latestRate?: ExchangeRate
  loading: boolean
  error: unknown
  /** Rows of the funds report (available, payable), by fund. */
  funds?: FundReportItem[]
  /** Estimated card statements. */
  statements?: CardStatement[]
  onCreate: () => void
  /** Pay a card, optionally from a given account (a fund paying its share of the statement). */
  onPayCard?: (cardId: number, fromId?: number) => void
}

export function AccountsView({
  accounts,
  archived,
  netWorth,
  netWorthError,
  latestRate,
  loading,
  error,
  funds,
  statements,
  onCreate,
  onPayCard,
}: AccountsViewProps) {
  const fundById = new Map((funds ?? []).map((item) => [item.account_id, item]))
  const statementById = new Map((statements ?? []).map((item) => [item.account_id, item]))
  const { local, funds: fundAccounts, foreign, cards } = groupAccounts(accounts)
  const title = netWorth ? `Patrimonio ${formatMoney(toMinor(netWorth.net_worth, BASE_CURRENCY))}` : 'Cuentas'
  const sub = netWorthError
    ? describeError(netWorthError)
    : foreign.length && latestRate
      ? `Dólares valorados a la TRM de ${formatMoney(rateToMinor(latestRate))} del ${formatDay(latestRate.date)}`
      : 'Saldos calculados a partir de tus movimientos'
  const create = (
    <Button size="sm" onClick={onCreate}>
      + Nueva cuenta
    </Button>
  )

  if (error) {
    return (
      <>
        <PageHeader title="Cuentas" actions={create} moreTo="/mas" />
        <Panel>
          <EmptyState>{describeError(error)}</EmptyState>
        </Panel>
      </>
    )
  }

  return (
    <>
      <PageHeader title={title} sub={loading ? undefined : sub} actions={create} moreTo="/mas" />
      {loading ? (
        <Panel>
          <EmptyState>Cargando cuentas…</EmptyState>
        </Panel>
      ) : accounts.length === 0 ? (
        <Panel>
          <EmptyState>Aún no tienes cuentas activas. Crea la primera para registrar movimientos.</EmptyState>
        </Panel>
      ) : (
        <>
          {netWorth ? (
            <Panel>
              <NetWorthBars netWorth={netWorth} accounts={[...accounts, ...archived]} />
            </Panel>
          ) : null}
          <div className={styles.columns}>
            {local.length ? (
              <Panel title="Cuentas en pesos">
                <RowList>
                  {local.map((account) => (
                    <AccountRow key={account.id} account={account} />
                  ))}
                </RowList>
              </Panel>
            ) : null}
            {fundAccounts.length ? (
              <InfoPanel
                title={
                  <h2 className={styles.groupTitle}>
                    <span className={styles.fundIcon}>
                      <Icon name="jar" size={20} />
                    </span>
                    Fondos
                  </h2>
                }
                infoLabel="Qué es un fondo"
                info={
                  <p>
                    Dinero apartado para un fin. El disponible descuenta lo gastado en sus categorías con cualquier
                    cuenta; “por pagar” es lo que el fondo aún debe transferir a las tarjetas. Los rendimientos se
                    ajustan con “Conciliar saldo”.
                  </p>
                }
              >
                {fundAccounts.map((account) => (
                  <FundItem key={account.id} account={account} item={fundById.get(account.id)} onPayCard={onPayCard} />
                ))}
              </InfoPanel>
            ) : null}
            {foreign.length ? (
              <InfoPanel
                title="Cuentas en dólares"
                infoLabel="Sobre las cuentas en dólares"
                info={<p>Los rendimientos se registran como ingresos en USD y se convierten con la TRM del día.</p>}
              >
                <RowList>
                  {foreign.map((account) => (
                    <AccountRow key={account.id} account={account} />
                  ))}
                </RowList>
              </InfoPanel>
            ) : null}
            {cards.length ? (
              <Panel title="Tarjetas de crédito">
                {cards.map((account) => (
                  <CardItem
                    key={account.id}
                    account={account}
                    statement={statementById.get(account.id)}
                    onPay={onPayCard ? (card) => onPayCard(card.id) : undefined}
                  />
                ))}
              </Panel>
            ) : null}
          </div>
        </>
      )}
      {archived.length ? (
        <Panel className={styles.archived}>
          <details>
            <summary>Archivadas ({archived.length})</summary>
            <RowList>
              {archived.map((account) => (
                <AccountRow key={account.id} account={account} />
              ))}
            </RowList>
          </details>
        </Panel>
      ) : null}
      <p className={styles.note}>
        Los créditos no son cuentas: sus cuotas se registran como gasto en Créditos. Toca una cuenta para ver sus
        movimientos.
      </p>
    </>
  )
}
