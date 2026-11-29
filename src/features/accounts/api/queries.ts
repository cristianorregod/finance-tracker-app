import { queryOptions, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '@/shared/api/client'
import { unwrap } from '@/shared/api/errors'
import { invalidateLedger, queryKeys } from '@/shared/api/query-keys'
import type { AdjustmentBody, CreateAccountBody, UpdateAccountBody } from '@/shared/api/types'

export const accountsQuery = (includeArchived = false) =>
  queryOptions({
    queryKey: [...queryKeys.accounts, { includeArchived }],
    queryFn: () => unwrap(api.GET('/v1/accounts', { params: { query: { include_archived: includeArchived } } })),
  })

export const accountQuery = (id: number) =>
  queryOptions({
    queryKey: [...queryKeys.accounts, 'detail', id],
    queryFn: () => unwrap(api.GET('/v1/accounts/{account_id}', { params: { path: { account_id: id } } })),
  })

export const netWorthQuery = queryOptions({
  queryKey: queryKeys.netWorth,
  queryFn: () => unwrap(api.GET('/v1/net-worth')),
})

export function useAccounts(includeArchived = false) {
  return useQuery(accountsQuery(includeArchived))
}

export function useAccount(id: number) {
  return useQuery({ ...accountQuery(id), enabled: Number.isInteger(id) && id > 0 })
}

export function useNetWorth() {
  return useQuery(netWorthQuery)
}

function useInvalidateAccounts() {
  const queryClient = useQueryClient()
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: queryKeys.accounts }),
      queryClient.invalidateQueries({ queryKey: queryKeys.netWorth }),
      queryClient.invalidateQueries({ queryKey: queryKeys.transactions }),
      queryClient.invalidateQueries({ queryKey: queryKeys.reports }),
    ])
}

export function useCreateAccount() {
  const invalidate = useInvalidateAccounts()
  return useMutation({
    mutationFn: (body: CreateAccountBody) => unwrap(api.POST('/v1/accounts', { body })),
    onSuccess: invalidate,
  })
}

export function useUpdateAccount(id: number) {
  const invalidate = useInvalidateAccounts()
  return useMutation({
    mutationFn: (body: UpdateAccountBody) =>
      unwrap(api.PATCH('/v1/accounts/{account_id}', { params: { path: { account_id: id } }, body })),
    onSuccess: invalidate,
  })
}

export function useSetAccountArchived(id: number) {
  const invalidate = useInvalidateAccounts()
  return useMutation({
    mutationFn: (archived: boolean) =>
      unwrap(
        archived
          ? api.POST('/v1/accounts/{account_id}/archive', { params: { path: { account_id: id } } })
          : api.POST('/v1/accounts/{account_id}/unarchive', { params: { path: { account_id: id } } }),
      ),
    onSuccess: invalidate,
  })
}

/** Record the adjustment that brings an account to its real balance ("Conciliar saldo"). */
export function useReconcileAccount() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (body: AdjustmentBody) => unwrap(api.POST('/v1/transactions', { body })),
    onSuccess: () => invalidateLedger(queryClient),
  })
}
