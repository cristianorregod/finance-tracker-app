import { queryOptions, useQuery } from '@tanstack/react-query'
import { api } from '@/shared/api/client'
import { unwrap } from '@/shared/api/errors'
import { queryKeys } from '@/shared/api/query-keys'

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

/** Net spending per day and its running total (at most 92 days). */
export const dailySpendingQuery = (from: string, to: string) =>
  queryOptions({
    queryKey: [...queryKeys.reports, 'daily-spending', from, to],
    queryFn: () => unwrap(api.GET('/v1/reports/daily-spending', { params: { query: { from, to } } })),
  })

export function useSpending(from: string, to: string, enabled = true) {
  return useQuery({ ...spendingQuery(from, to), enabled })
}

export function useCashFlow(from: string, to: string) {
  return useQuery(cashFlowQuery(from, to))
}

export function useDailySpending(from: string, to: string, enabled = true) {
  return useQuery({ ...dailySpendingQuery(from, to), enabled })
}
