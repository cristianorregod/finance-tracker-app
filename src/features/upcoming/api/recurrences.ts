import { queryOptions, useQuery } from '@tanstack/react-query'
import { api } from '@/shared/api/client'
import { unwrap } from '@/shared/api/errors'
import { queryKeys } from '@/shared/api/query-keys'

/** The recurrence templates (salary, rent, subscriptions…) behind Próximos pagos. */
export const recurrencesQuery = queryOptions({
  queryKey: [...queryKeys.recurrences, 'list'],
  queryFn: () => unwrap(api.GET('/v1/recurrences')),
})

export function useRecurrences() {
  return useQuery(recurrencesQuery)
}
