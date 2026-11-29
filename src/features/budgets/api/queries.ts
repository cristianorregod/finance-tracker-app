import { queryOptions, useQuery } from '@tanstack/react-query'
import { api } from '@/shared/api/client'
import { unwrap } from '@/shared/api/errors'
import { queryKeys } from '@/shared/api/query-keys'

/** The budget of the period containing `on` (today when absent), as of that day. */
export const budgetStatusQuery = (on?: string) =>
  queryOptions({
    queryKey: [...queryKeys.reports, 'budget-status', on ?? 'today'],
    queryFn: () => unwrap(api.GET('/v1/reports/budget-status', { params: { query: on ? { on } : {} } })),
  })

export function useBudgetStatus(on?: string) {
  return useQuery(budgetStatusQuery(on))
}
