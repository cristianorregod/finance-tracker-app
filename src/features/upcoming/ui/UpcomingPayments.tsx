import { Link } from 'react-router'
import { describeError } from '@/shared/api/errors'
import { EmptyState, Panel } from '@/shared/ui/molecules/Panel'
import { useAccounts } from '@/features/accounts/api/queries'
import { useUpcoming } from '../api/queries'
import { upcomingRow } from '../model/upcoming'
import { UpcomingList } from './UpcomingList'

interface UpcomingPaymentsProps {
  /** Show only the first items, with a link to /proximos (Inicio). */
  limit?: number
  onPayCard?: (cardId: number) => void
  className?: string
}

/** The "Próximos pagos" panel: recurrences and card payments of the next 30 days, overdue first. */
export function UpcomingPayments({ limit, onPayCard, className }: UpcomingPaymentsProps) {
  const upcoming = useUpcoming()
  const accounts = useAccounts(true)
  const accountName = (id: number) => accounts.data?.find((account) => account.id === id)?.name
  const items = upcoming.data?.items ?? []
  const shown = limit ? items.slice(0, limit) : items

  return (
    <Panel
      title="Próximos pagos"
      className={className}
      aside={limit && items.length > 0 ? <Link to="/proximos">Ver todos</Link> : undefined}
    >
      {upcoming.error ? (
        <EmptyState>{describeError(upcoming.error)}</EmptyState>
      ) : !upcoming.data ? (
        <EmptyState>Cargando…</EmptyState>
      ) : items.length === 0 ? (
        <EmptyState>Nada pendiente en los próximos 30 días.</EmptyState>
      ) : (
        <UpcomingList entries={shown.map((item) => ({ item, row: upcomingRow(item, accountName) }))} onPayCard={onPayCard} />
      )}
    </Panel>
  )
}
