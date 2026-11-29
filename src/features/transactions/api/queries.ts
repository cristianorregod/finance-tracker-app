import { infiniteQueryOptions, queryOptions, useInfiniteQuery, useQuery, useQueryClient } from '@tanstack/react-query'
import { useCallback, useSyncExternalStore } from 'react'
import { api } from '@/shared/api/client'
import { describeError, unwrap } from '@/shared/api/errors'
import { invalidateLedger, queryKeys } from '@/shared/api/query-keys'
import type { Transaction } from '@/shared/api/types'
import { dismissToast, showToast } from '@/shared/ui/molecules/toast-store'
import { type TransactionFilters, toApiQuery } from '../model/filters'
import {
  getHiddenTransactions,
  hideTransactions,
  showTransactions,
  subscribeHiddenTransactions,
} from '../model/pending-deletes'

export const PAGE_SIZE = 50

export const transactionsQuery = (filters: TransactionFilters, limit = PAGE_SIZE) =>
  infiniteQueryOptions({
    queryKey: [...queryKeys.transactions, 'list', filters, limit],
    queryFn: ({ pageParam }) =>
      unwrap(
        api.GET('/v1/transactions', {
          params: { query: { ...toApiQuery(filters), limit, cursor: pageParam ?? undefined } },
        }),
      ),
    initialPageParam: null as string | null,
    getNextPageParam: (page) => page.next_cursor,
  })

export function useTransactions(filters: TransactionFilters, limit = PAGE_SIZE) {
  const query = useInfiniteQuery(transactionsQuery(filters, limit))
  const transactions = query.data?.pages.flatMap((page) => page.items) ?? []
  return { ...query, transactions }
}

/** The latest movements (one page), e.g. for frequent categories and recent activity. */
export const recentTransactionsQuery = (limit = 100) =>
  queryOptions({
    queryKey: [...queryKeys.transactions, 'recent', limit],
    queryFn: () => unwrap(api.GET('/v1/transactions', { params: { query: { limit } } })),
    select: (page) => page.items,
  })

export function useRecentTransactions(limit = 100) {
  return useQuery(recentTransactionsQuery(limit))
}

export const transactionQuery = (id: number) =>
  queryOptions({
    queryKey: [...queryKeys.transactions, 'detail', id],
    queryFn: () =>
      unwrap(api.GET('/v1/transactions/{transaction_id}', { params: { path: { transaction_id: id } } })),
  })

export function useTransaction(id: number | null) {
  return useQuery({ ...transactionQuery(id ?? 0), enabled: id !== null && id > 0 })
}

/** Every member of a split purchase. */
export function useTransactionGroup(groupId: string | null | undefined) {
  return useQuery({
    queryKey: [...queryKeys.transactions, 'group', groupId],
    queryFn: () => unwrap(api.GET('/v1/transactions', { params: { query: { group_id: groupId ?? '', limit: 100 } } })),
    select: (page) => [...page.items].sort((a, b) => a.id - b.id),
    enabled: Boolean(groupId),
  })
}

/** Ids hidden by a pending (undoable) delete. */
export function useHiddenTransactions(): ReadonlySet<number> {
  return useSyncExternalStore(subscribeHiddenTransactions, getHiddenTransactions, getHiddenTransactions)
}

/**
 * Delete with undo: hide the movement (or the whole split purchase) at once, show an undo
 * toast, and only call DELETE when the toast expires. Undo cancels the request entirely.
 */
export function useDeleteWithUndo() {
  const queryClient = useQueryClient()
  return useCallback(
    (transaction: Transaction) => {
      const ids = [transaction.id]
      const group = transaction.group_id
      hideTransactions(ids)
      const commit = async () => {
        try {
          await unwrap(
            api.DELETE('/v1/transactions/{transaction_id}', {
              params: { path: { transaction_id: transaction.id }, query: { delete_group: Boolean(group) } },
              // Lets the request finish even if the page is closing.
              keepalive: true,
            }),
          )
          await invalidateLedger(queryClient)
        } catch (error) {
          showToast({ message: `No se pudo eliminar: ${describeError(error)}` })
        } finally {
          showTransactions(ids)
        }
      }
      showToast({
        message: group ? 'Compra eliminada' : 'Movimiento eliminado',
        action: { label: 'Deshacer', onAction: () => showTransactions(ids) },
        onExpire: () => void commit(),
      })
    },
    [queryClient],
  )
}

/** Commit any pending delete right away when the page is being hidden or closed. */
export function flushPendingDeletes(): void {
  if (getHiddenTransactions().size > 0) dismissToast()
}

/** Is this item hidden by a pending delete (deleting one member hides the whole purchase)? */
export function isHidden(members: Transaction[], hidden: ReadonlySet<number>): boolean {
  return members.some((member) => hidden.has(member.id))
}
