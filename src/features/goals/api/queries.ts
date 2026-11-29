import { queryOptions, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '@/shared/api/client'
import { unwrap } from '@/shared/api/errors'
import { invalidatePlanning, queryKeys } from '@/shared/api/query-keys'
import type { CreateGoalBody, UpdateGoalBody } from '@/shared/api/types'

/** Active goals with their progress, suggested monthly contribution and status. */
export const goalsQuery = queryOptions({
  queryKey: [...queryKeys.goals, 'list'],
  queryFn: () => unwrap(api.GET('/v1/goals')),
})

export function useGoals() {
  return useQuery(goalsQuery)
}

export function useCreateGoal() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (body: CreateGoalBody) => unwrap(api.POST('/v1/goals', { body })),
    onSuccess: () => invalidatePlanning(queryClient),
  })
}

export function useUpdateGoal() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, body }: { id: number; body: UpdateGoalBody }) =>
      unwrap(api.PATCH('/v1/goals/{goal_id}', { params: { path: { goal_id: id } }, body })),
    onSuccess: () => invalidatePlanning(queryClient),
  })
}

export function useArchiveGoal() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: number) => unwrap(api.POST('/v1/goals/{goal_id}/archive', { params: { path: { goal_id: id } } })),
    onSuccess: () => invalidatePlanning(queryClient),
  })
}
