import { Link } from 'react-router'
import { describeError } from '@/shared/api/errors'
import { useSheetParams } from '@/shared/hooks/useSheetParams'
import { EmptyState, Panel } from '@/shared/ui/molecules/Panel'
import { useAccounts } from '@/features/accounts/api/queries'
import { useUpcomingActions } from '../api/actions'
import { useUpcoming } from '../api/queries'
import { findOccurrence, occurrenceKey, upcomingRow } from '../model/upcoming'
import { ConfirmSheet } from './ConfirmSheet'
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
  const actions = useUpcomingActions()
  const { params, openSheet, closeSheet } = useSheetParams()
  const accountName = (id: number) => accounts.data?.find((account) => account.id === id)?.name
  const items = upcoming.data?.items ?? []
  const shown = limit ? items.slice(0, limit) : items
  const open = findOccurrence(items, params.get('pago'))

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
        <UpcomingList
          entries={shown.map((item) => ({ item, row: upcomingRow(item, accountName) }))}
          isBusy={actions.isBusy}
          onOpen={(item) => openSheet({ pago: occurrenceKey(item) })}
          onConfirm={actions.tapConfirm}
          onLink={actions.tapLink}
          onSkip={actions.tapSkip}
          onPayCard={onPayCard}
        />
      )}
      {open ? (
        <ConfirmSheet
          key={occurrenceKey(open)}
          item={open}
          row={upcomingRow(open, accountName)}
          onConfirm={(body) => actions.confirmItem(open, body)}
          onLink={() => actions.linkMatch(open)}
          onSkip={() => actions.skipItem(open)}
          onClose={closeSheet}
        />
      ) : null}
    </Panel>
  )
}
