import { useMemo } from 'react'
import { Link } from 'react-router'
import { describeError } from '@/shared/api/errors'
import { useSheetParams } from '@/shared/hooks/useSheetParams'
import { Button } from '@/shared/ui/atoms/Button'
import { EmptyState, Panel } from '@/shared/ui/molecules/Panel'
import { useLookups } from '../api/lookups'
import { useTransactions } from '../api/queries'
import { EMPTY_FILTERS } from '../model/filters'
import { TransactionFeed } from './TransactionFeed'
import styles from './Transactions.module.css'

/** Movements of one account, newest first, with load more. */
export function AccountMovements({ accountId }: { accountId: number }) {
  const filters = useMemo(() => ({ ...EMPTY_FILTERS, accountId }), [accountId])
  const list = useTransactions(filters, 30)
  const { lookups } = useLookups()
  const { openSheet } = useSheetParams()

  return (
    <Panel title="Movimientos" aside={<Link to={`/movimientos?cuenta=${accountId}`}>Buscar y filtrar</Link>}>
      {list.error ? (
        <EmptyState>{describeError(list.error)}</EmptyState>
      ) : list.isPending ? (
        <EmptyState>Cargando…</EmptyState>
      ) : list.transactions.length === 0 ? (
        <EmptyState>Esta cuenta aún no tiene movimientos.</EmptyState>
      ) : (
        <TransactionFeed
          transactions={list.transactions}
          lookups={lookups}
          onOpen={(item) => openSheet({ tx: String(item.members[0]?.id) })}
        />
      )}
      {list.hasNextPage ? (
        <div className={styles.more}>
          <Button size="sm" onClick={() => void list.fetchNextPage()} disabled={list.isFetchingNextPage}>
            {list.isFetchingNextPage ? 'Cargando…' : 'Cargar más'}
          </Button>
        </div>
      ) : null}
    </Panel>
  )
}
