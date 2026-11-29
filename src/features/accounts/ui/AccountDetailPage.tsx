import { type ReactNode, useState } from 'react'
import { useParams } from 'react-router'
import { describeError } from '@/shared/api/errors'
import type { Account } from '@/shared/api/types'
import { todayISO } from '@/shared/lib/dates'
import { formatSigned, type Minor } from '@/shared/lib/money'
import { showToast } from '@/shared/ui/molecules/toast-store'
import { PageHeader } from '@/shared/ui/molecules/PageHeader'
import { EmptyState, Panel } from '@/shared/ui/molecules/Panel'
import { useSheetParams } from '@/shared/hooks/useSheetParams'
import { useCategories } from '@/features/categories/api/queries'
import { useCardStatements, useFundCategories, useFundsReport, useReplaceFundCategories } from '../api/planning'
import { useAccount, useReconcileAccount, useSetAccountArchived, useUpdateAccount } from '../api/queries'
import { toUpdateAccountBody } from '../model/account-form'
import { isCard, isFund } from '../model/accounts'
import { toReconciliationBody } from '../model/reconcile'
import { AccountFormSheet } from './AccountFormSheet'
import { AccountSummary } from './AccountSummary'
import styles from './Accounts.module.css'
import { FundLinksSheet } from './FundLinksSheet'
import { FundPanel } from './FundPanel'
import { ReconcileSheet } from './ReconcileSheet'

interface AccountDetailPageProps {
  /** The account's movements (provided by the app, from the transactions feature). */
  renderMovements?: (account: Account) => ReactNode
  /** Pay a card, optionally from a given account (a fund paying its share of the statement). */
  onPayCard?: (cardId: number, fromId?: number) => void
}

export function AccountDetailPage({ renderMovements, onPayCard }: AccountDetailPageProps) {
  const id = Number(useParams().id)
  const account = useAccount(id)
  const update = useUpdateAccount(id)
  const setArchived = useSetAccountArchived(id)
  const reconcile = useReconcileAccount()
  const [editing, setEditing] = useState(false)
  const [reconciling, setReconciling] = useState(false)
  const { params, openSheet, closeSheet } = useSheetParams()
  const fund = account.data ? isFund(account.data) : false
  const card = account.data ? isCard(account.data) : false
  const funds = useFundsReport(fund)
  const links = useFundCategories(id, fund)
  const categories = useCategories()
  const replaceLinks = useReplaceFundCategories(id)
  const statements = useCardStatements(card)
  const back = { to: '/cuentas', label: 'Cuentas' }

  if (account.isPending || account.error || !account.data) {
    return (
      <>
        <PageHeader title="Cuenta" back={back} />
        <Panel>
          <EmptyState>{account.error ? describeError(account.error) : 'Cargando…'}</EmptyState>
        </Panel>
      </>
    )
  }

  const data = account.data
  const toggleArchived = () =>
    setArchived.mutate(!data.is_archived, {
      onSuccess: () => showToast({ message: data.is_archived ? 'Cuenta restaurada' : 'Cuenta archivada' }),
      onError: (error) => showToast({ message: describeError(error) }),
    })
  const recordReconciliation = async (difference: Minor) => {
    await reconcile.mutateAsync(toReconciliationBody(data, difference, todayISO()))
    const sign = difference > 0n ? '+' : ''
    showToast({ message: `Saldo conciliado: ajuste de ${sign}${formatSigned(difference, data.currency)}` })
  }

  return (
    <>
      <PageHeader title={data.name} back={back} />
      <div className={styles.detailGrid}>
        <div className={styles.column}>
          <AccountSummary
            account={data}
            statement={statements.data?.cards.find((item) => item.account_id === data.id)}
            onEdit={() => setEditing(true)}
            onToggleArchived={toggleArchived}
            archiving={setArchived.isPending}
            onPay={onPayCard && !data.is_archived ? () => onPayCard(data.id) : undefined}
            onReconcile={data.is_archived ? undefined : () => setReconciling(true)}
          />
          {fund ? (
            <FundPanel
              item={funds.data?.funds.find((item) => item.account_id === data.id)}
              links={links.data}
              error={links.error ? describeError(links.error) : null}
              onEditLinks={
                links.data && categories.data && !data.is_archived ? () => openSheet({ cubre: '1' }) : undefined
              }
              onPayCard={onPayCard}
            />
          ) : null}
        </div>
        {renderMovements ? renderMovements(data) : null}
      </div>
      {editing ? (
        <AccountFormSheet
          account={data}
          onSubmit={(values) => update.mutateAsync(toUpdateAccountBody(values))}
          onClose={() => setEditing(false)}
        />
      ) : null}
      {fund && params.get('cubre') && links.data && categories.data ? (
        <FundLinksSheet
          fundName={data.name}
          links={links.data}
          groups={categories.data}
          onSubmit={(body) =>
            replaceLinks.mutateAsync(body).then(() => showToast({ message: 'Categorías del fondo guardadas' }))
          }
          onClose={closeSheet}
        />
      ) : null}
      {reconciling ? (
        <ReconcileSheet account={data} onSubmit={recordReconciliation} onClose={() => setReconciling(false)} />
      ) : null}
    </>
  )
}
