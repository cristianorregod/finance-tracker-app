import { AccountDetailPage } from '@/features/accounts/ui/AccountDetailPage'
import { AccountsPage } from '@/features/accounts/ui/AccountsPage'
import { AccountMovements } from '@/features/transactions/ui/AccountMovements'
import { useOpenEntry } from './useOpenEntry'

/** The accounts screens, wired to the capture sheet and the transactions feature. */
export function AccountsRoute() {
  const { payCard } = useOpenEntry()
  return <AccountsPage onPayCard={payCard} />
}

export function AccountDetailRoute() {
  const { payCard } = useOpenEntry()
  return (
    <AccountDetailPage onPayCard={payCard} renderMovements={(account) => <AccountMovements accountId={account.id} />} />
  )
}
