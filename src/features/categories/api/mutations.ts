import { useMutation, useQueryClient } from '@tanstack/react-query'
import { api } from '@/shared/api/client'
import { unwrap } from '@/shared/api/errors'
import { queryKeys } from '@/shared/api/query-keys'
import type { CreateCategoryBody, UpdateCategoryBody } from '@/shared/api/types'

function useInvalidate(ledger = false) {
  const queryClient = useQueryClient()
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: queryKeys.categories }),
      ...(ledger
        ? [
            queryClient.invalidateQueries({ queryKey: queryKeys.transactions }),
            queryClient.invalidateQueries({ queryKey: queryKeys.reports }),
          ]
        : []),
    ])
}

export function useCreateCategory() {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: (body: CreateCategoryBody) => unwrap(api.POST('/v1/categories', { body })),
    onSuccess: invalidate,
  })
}

export function useUpdateCategory() {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: ({ id, body }: { id: number; body: UpdateCategoryBody }) =>
      unwrap(api.PATCH('/v1/categories/{category_id}', { params: { path: { category_id: id } }, body })),
    onSuccess: invalidate,
  })
}

export function useSetCategoryArchived() {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: ({ id, archived }: { id: number; archived: boolean }) =>
      unwrap(
        archived
          ? api.POST('/v1/categories/{category_id}/archive', { params: { path: { category_id: id } } })
          : api.POST('/v1/categories/{category_id}/unarchive', { params: { path: { category_id: id } } }),
      ),
    onSuccess: invalidate,
  })
}

/** Move every movement (and, for a group, its categories) to the target and archive the source. */
export function useMergeCategory() {
  const invalidate = useInvalidate(true)
  return useMutation({
    mutationFn: ({ id, targetId }: { id: number; targetId: number }) =>
      unwrap(
        api.POST('/v1/categories/{category_id}/merge', {
          params: { path: { category_id: id } },
          body: { target_id: targetId },
        }),
      ),
    onSuccess: invalidate,
  })
}
