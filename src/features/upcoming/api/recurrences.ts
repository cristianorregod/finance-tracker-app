import { queryOptions, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '@/shared/api/client'
import { unwrap } from '@/shared/api/errors'
import { invalidatePlanning, queryKeys } from '@/shared/api/query-keys'
import type { CreateRecurrenceBody } from '@/shared/api/types'

/** The recurrence templates (salary, rent, subscriptions…) behind Próximos pagos. */
export const recurrencesQuery = queryOptions({
  queryKey: [...queryKeys.recurrences, 'list'],
  queryFn: () => unwrap(api.GET('/v1/recurrences')),
})

export function useRecurrences() {
  return useQuery(recurrencesQuery)
}

export function useCreateRecurrence() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (body: CreateRecurrenceBody) => unwrap(api.POST('/v1/recurrences', { body })),
    onSuccess: () => invalidatePlanning(queryClient),
  })
}
