import { describeError } from '@/shared/api/errors'
import type { Account, ExchangeRate, NetWorth } from '@/shared/api/types'
import { formatDay } from '@/shared/lib/dates'
import { BASE_CURRENCY, formatMoney, toMinor } from '@/shared/lib/money'
import { Button } from '@/shared/ui/atoms/Button'
import { Icon } from '@/shared/ui/atoms/Icon'
import { RowList } from '@/shared/ui/molecules/ListRow'
import { PageHeader } from '@/shared/ui/molecules/PageHeader'
import { EmptyState, Panel } from '@/shared/ui/molecules/Panel'
import { groupAccounts } from '../model/accounts'
import { rateToMinor } from '../model/rates'
import { AccountRow } from './AccountRow'
import styles from './Accounts.module.css'
import { CardItem } from './CardItem'
import { NetWorthBars } from './NetWorthBars'

interface AccountsViewProps {
  accounts: Account[]
  archived: Account[]
  netWorth?: NetWorth
  netWorthError: unknown
  latestRate?: ExchangeRate
  loading: boolean
  error: unknown
  onCreate: () => void
  onPayCard?: (card: Account) => void
}

export function AccountsView({
  accounts,
  archived,
  netWorth,
  netWorthError,
  latestRate,
  loading,
  error,
  onCreate,
  onPayCard,
}: AccountsViewProps) {
  const { local, funds, foreign, cards } = groupAccounts(accounts)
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
          <div className={styles.grid}>
            {local.length ? (
              <Panel title="Cuentas en pesos">
                <RowList>
                  {local.map((account) => (
                    <AccountRow key={account.id} account={account} />
                  ))}
                </RowList>
              </Panel>
            ) : null}
            {funds.length ? (
              <Panel
                title={
                  <h2 className={styles.groupTitle}>
                    <span className={styles.fundIcon}>
                      <Icon name="jar" size={20} />
                    </span>
                    Fondos
                  </h2>
                }
              >
                <RowList>
                  {funds.map((account) => (
                    <AccountRow key={account.id} account={account} />
                  ))}
                </RowList>
                <p className={styles.panelNote}>
                  Dinero apartado para un fin. Pagar la tarjeta con un fondo es una transferencia; los rendimientos se
                  ajustan con “Conciliar saldo”.
                </p>
              </Panel>
            ) : null}
            {foreign.length ? (
              <Panel title="Cuentas en dólares">
                <RowList>
                  {foreign.map((account) => (
                    <AccountRow key={account.id} account={account} />
                  ))}
                </RowList>
                <p className={styles.panelNote}>
                  Los rendimientos se registran como ingresos en USD y se convierten con la TRM del día.
                </p>
              </Panel>
            ) : null}
            {cards.length ? (
              <Panel title="Tarjetas de crédito">
                {cards.map((account) => (
                  <CardItem key={account.id} account={account} onPay={onPayCard} />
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
