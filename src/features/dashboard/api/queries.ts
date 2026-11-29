import { queryOptions, useQuery } from '@tanstack/react-query'
import { api } from '@/shared/api/client'
import { unwrap } from '@/shared/api/errors'
import { queryKeys } from '@/shared/api/query-keys'
import type { Transaction } from '@/shared/api/types'

export const spendingQuery = (from: string, to: string) =>
  queryOptions({
    queryKey: [...queryKeys.reports, 'spending', from, to],
    queryFn: () => unwrap(api.GET('/v1/reports/spending-by-category', { params: { query: { from, to } } })),
  })

export const cashFlowQuery = (from: string, to: string) =>
  queryOptions({
    queryKey: [...queryKeys.reports, 'cash-flow', from, to],
    queryFn: () => unwrap(api.GET('/v1/reports/cash-flow', { params: { query: { from, to } } })),
  })

const PAGE_LIMIT = 100
const MAX_PAGES = 20

/**
 * Every movement in a date range (paging through the API). There is no daily report
 * endpoint, so the month's pace chart is computed from the movements themselves.
 */
export const movementsInRangeQuery = (from: string, to: string) =>
  queryOptions({
    queryKey: [...queryKeys.transactions, 'range', from, to],
    queryFn: async () => {
      const items: Transaction[] = []
      let cursor: string | undefined
      for (let page = 0; page < MAX_PAGES; page += 1) {
        const result = await unwrap(
          api.GET('/v1/transactions', { params: { query: { from, to, limit: PAGE_LIMIT, cursor } } }),
        )
        items.push(...result.items)
        if (!result.next_cursor) break
        cursor = result.next_cursor
      }
      return items
    },
  })

export function useSpending(from: string, to: string) {
  return useQuery(spendingQuery(from, to))
}

export function useCashFlow(from: string, to: string) {
  return useQuery(cashFlowQuery(from, to))
}

export function useMovementsInRange(from: string, to: string) {
  return useQuery(movementsInRangeQuery(from, to))
}
