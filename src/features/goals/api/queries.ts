import { queryOptions, useQuery } from '@tanstack/react-query'
import { api } from '@/shared/api/client'
import { unwrap } from '@/shared/api/errors'
import { queryKeys } from '@/shared/api/query-keys'

/** Active goals with their progress, suggested monthly contribution and status. */
export const goalsQuery = queryOptions({
  queryKey: [...queryKeys.goals, 'list'],
  queryFn: () => unwrap(api.GET('/v1/goals')),
})

export function useGoals() {
  return useQuery(goalsQuery)
}
