import { queryOptions, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '@/shared/api/client'
import { unwrap } from '@/shared/api/errors'
import { invalidatePlanning, queryKeys } from '@/shared/api/query-keys'
import type { BudgetLineBody, BudgetSettings, PutBudgetLineBody } from '@/shared/api/types'

/** The budget of the period containing `on` (today when absent), as of that day. */
export const budgetStatusQuery = (on?: string) =>
  queryOptions({
    queryKey: [...queryKeys.reports, 'budget-status', on ?? 'today'],
    queryFn: () => unwrap(api.GET('/v1/reports/budget-status', { params: { query: on ? { on } : {} } })),
  })

export const budgetSettingsQuery = queryOptions({
  queryKey: queryKeys.budgetSettings,
  queryFn: () => unwrap(api.GET('/v1/budget-settings')),
})

export function useBudgetStatus(on?: string) {
  return useQuery(budgetStatusQuery(on))
}

export function useBudgetSettings() {
  return useQuery(budgetSettingsQuery)
}

/** "Guardar montos": replace every line of a period (saving it when it was inherited). */
export function useReplaceBudgetLines() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ startsOn, lines }: { startsOn: string; lines: BudgetLineBody[] }) =>
      unwrap(api.PUT('/v1/budgets/{starts_on}/lines', { params: { path: { starts_on: startsOn } }, body: { lines } })),
    onSuccess: () => invalidatePlanning(queryClient),
  })
}

/** Create or change one line of a period. */
export function usePutBudgetLine() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ startsOn, categoryId, body }: { startsOn: string; categoryId: number; body: PutBudgetLineBody }) =>
      unwrap(
        api.PUT('/v1/budgets/{starts_on}/lines/{category_id}', {
          params: { path: { starts_on: startsOn, category_id: categoryId } },
          body,
        }),
      ),
    onSuccess: () => invalidatePlanning(queryClient),
  })
}

export function useDeleteBudgetLine() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ startsOn, categoryId }: { startsOn: string; categoryId: number }) =>
      unwrap(
        api.DELETE('/v1/budgets/{starts_on}/lines/{category_id}', {
          params: { path: { starts_on: startsOn, category_id: categoryId } },
        }),
      ),
    onSuccess: () => invalidatePlanning(queryClient),
  })
}

export function useUpdateBudgetSettings() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (body: BudgetSettings) => unwrap(api.PUT('/v1/budget-settings', { body })),
    onSuccess: () => invalidatePlanning(queryClient),
  })
}
