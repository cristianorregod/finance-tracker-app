import { queryOptions, useQuery } from '@tanstack/react-query'
import { api } from '@/shared/api/client'
import { unwrap } from '@/shared/api/errors'
import { queryKeys } from '@/shared/api/query-keys'

/** Pending recurrences (overdue first, with a possible match) and estimated card payments. */
export const upcomingQuery = (days = 30) =>
  queryOptions({
    queryKey: [...queryKeys.reports, 'upcoming', days],
    queryFn: () => unwrap(api.GET('/v1/reports/upcoming', { params: { query: { days } } })),
  })

export function useUpcoming(days = 30) {
  return useQuery(upcomingQuery(days))
}
