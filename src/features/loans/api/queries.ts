import { queryOptions, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '@/shared/api/client'
import { unwrap } from '@/shared/api/errors'
import { invalidatePlanning, queryKeys } from '@/shared/api/query-keys'
import type { CreateLoanBody, UpdateLoanBody } from '@/shared/api/types'

/** Active loans with installments paid by calendar, the month check and the monthly total. */
export const loansQuery = queryOptions({
  queryKey: [...queryKeys.loans, 'list'],
  queryFn: () => unwrap(api.GET('/v1/loans')),
})

export function useLoans() {
  return useQuery(loansQuery)
}

/** Create a loan card; with add_to_upcoming it also creates its monthly recurrence. */
export function useCreateLoan() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (body: CreateLoanBody) => unwrap(api.POST('/v1/loans', { body })),
    onSuccess: () => invalidatePlanning(queryClient),
  })
}

export function useUpdateLoan() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, body }: { id: number; body: UpdateLoanBody }) =>
      unwrap(api.PATCH('/v1/loans/{loan_id}', { params: { path: { loan_id: id } }, body })),
    onSuccess: () => invalidatePlanning(queryClient),
  })
}

export function useArchiveLoan() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: number) => unwrap(api.POST('/v1/loans/{loan_id}/archive', { params: { path: { loan_id: id } } })),
    onSuccess: () => invalidatePlanning(queryClient),
  })
}
