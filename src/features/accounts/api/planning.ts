import { queryOptions, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '@/shared/api/client'
import { unwrap } from '@/shared/api/errors'
import { invalidatePlanning, queryKeys } from '@/shared/api/query-keys'
import type { ReplaceFundCategoriesBody } from '@/shared/api/types'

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

export const fundCategoriesQuery = (accountId: number) =>
  queryOptions({
    queryKey: [...queryKeys.accounts, 'fund-categories', accountId],
    queryFn: () =>
      unwrap(api.GET('/v1/accounts/{account_id}/fund-categories', { params: { path: { account_id: accountId } } })),
  })

export function useFundsReport(enabled = true) {
  return useQuery({ ...fundsReportQuery, enabled })
}

export function useCardStatements(enabled = true) {
  return useQuery({ ...cardStatementsQuery, enabled })
}

export function useFundCategories(accountId: number, enabled = true) {
  return useQuery({ ...fundCategoriesQuery(accountId), enabled })
}

/** Replace the categories a fund covers; the links that leave are closed, not deleted. */
export function useReplaceFundCategories(accountId: number) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (body: ReplaceFundCategoriesBody) =>
      unwrap(
        api.PUT('/v1/accounts/{account_id}/fund-categories', { params: { path: { account_id: accountId } }, body }),
      ),
    onSuccess: () =>
      Promise.all([
        invalidatePlanning(queryClient),
        queryClient.invalidateQueries({ queryKey: [...queryKeys.accounts, 'fund-categories', accountId] }),
      ]),
  })
}
