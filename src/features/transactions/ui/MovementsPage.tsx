import { useCallback, useMemo } from 'react'
import { useSearchParams } from 'react-router'
import { describeError } from '@/shared/api/errors'
import { useSheetParams } from '@/shared/hooks/useSheetParams'
import { Button } from '@/shared/ui/atoms/Button'
import { PageHeader } from '@/shared/ui/molecules/PageHeader'
import { EmptyState, Panel } from '@/shared/ui/molecules/Panel'
import { useAccounts } from '@/features/accounts/api/queries'
import { useCategories } from '@/features/categories/api/queries'
import { useLookups } from '../api/lookups'
import { useTransactions } from '../api/queries'
import { filtersFromParams, filtersToParams, hasFilters, type TransactionFilters } from '../model/filters'
import { MovementsToolbar } from './MovementsToolbar'
import { TransactionFeed } from './TransactionFeed'
import styles from './Transactions.module.css'

export function MovementsPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const filterKey = filtersToParams(filtersFromParams(searchParams)).toString()
  const filters = useMemo(() => filtersFromParams(new URLSearchParams(filterKey)), [filterKey])
  const { openSheet } = useSheetParams()
  const accounts = useAccounts(true)
  const categories = useCategories()
  const { lookups } = useLookups()
  const list = useTransactions(filters)

  const onChange = useCallback(
    (next: TransactionFilters) => setSearchParams(filtersToParams(next), { replace: true }),
    [setSearchParams],
  )

  const count = list.transactions.length
  const sub = list.isPending
    ? 'Cargando…'
    : `${count} ${count === 1 ? 'movimiento' : 'movimientos'}${list.hasNextPage ? ' cargados' : ''}${hasFilters(filters) ? ' con estos filtros' : ''}`

  return (
    <>
      <PageHeader title="Movimientos" sub={sub} moreTo="/mas" />
      <MovementsToolbar
        filters={filters}
        onChange={onChange}
        accounts={accounts.data ?? []}
        categories={categories.data ?? []}
        canClear={hasFilters(filters)}
      />
      <Panel>
        {list.error ? (
          <EmptyState>{describeError(list.error)}</EmptyState>
        ) : list.isPending ? (
          <EmptyState>Cargando movimientos…</EmptyState>
        ) : count === 0 ? (
          <EmptyState>
            {hasFilters(filters) ? 'No hay movimientos con esos filtros.' : 'Aún no hay movimientos registrados.'}
          </EmptyState>
        ) : (
          <TransactionFeed
            transactions={list.transactions}
            lookups={lookups}
            onOpen={(item) => openSheet({ tx: String(item.members[0]?.id) })}
          />
        )}
      </Panel>
      {list.hasNextPage ? (
        <div className={styles.more}>
          <Button onClick={() => void list.fetchNextPage()} disabled={list.isFetchingNextPage}>
            {list.isFetchingNextPage ? 'Cargando…' : 'Cargar más'}
          </Button>
        </div>
      ) : null}
    </>
  )
}
