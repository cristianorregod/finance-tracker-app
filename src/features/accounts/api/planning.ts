import { queryOptions, useQuery } from '@tanstack/react-query'
import { api } from '@/shared/api/client'
import { unwrap } from '@/shared/api/errors'
import { queryKeys } from '@/shared/api/query-keys'

/** Each fund's balance, available money, what it owes to cards and its period view. */
export const fundsReportQuery = queryOptions({
  queryKey: [...queryKeys.reports, 'funds'],
  queryFn: () => unwrap(api.GET('/v1/reports/funds')),
})

/** The estimated statement of each card: last cut, amount due, due date and current cycle. */
export const cardStatementsQuery = queryOptions({
  queryKey: [...queryKeys.reports, 'card-statements'],
  queryFn: () => unwrap(api.GET('/v1/reports/card-statements')),
})

export function useFundsReport(enabled = true) {
  return useQuery({ ...fundsReportQuery, enabled })
}

export function useCardStatements(enabled = true) {
  return useQuery({ ...cardStatementsQuery, enabled })
}
