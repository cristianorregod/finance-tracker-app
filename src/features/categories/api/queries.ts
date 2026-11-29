import { queryOptions, useQuery } from '@tanstack/react-query'
import { api } from '@/shared/api/client'
import { unwrap } from '@/shared/api/errors'
import { queryKeys } from '@/shared/api/query-keys'

/** The category tree. Archived ones are included so old movements keep their names. */
export const categoriesQuery = queryOptions({
  queryKey: [...queryKeys.categories, { includeArchived: true }],
  queryFn: () => unwrap(api.GET('/v1/categories', { params: { query: { include_archived: true } } })),
  staleTime: 5 * 60_000,
})

export function useCategories() {
  return useQuery(categoriesQuery)
}
