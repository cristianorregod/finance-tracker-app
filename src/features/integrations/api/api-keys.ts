import { queryOptions, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '@/shared/api/client'
import { unwrap } from '@/shared/api/errors'
import { queryKeys } from '@/shared/api/query-keys'
import type { CreateApiKeyBody } from '@/shared/api/types'

export const apiKeysQuery = queryOptions({
  queryKey: queryKeys.apiKeys,
  queryFn: () => unwrap(api.GET('/v1/api-keys')),
})

export function useApiKeys() {
  return useQuery(apiKeysQuery)
}

/** The response holds the whole key: it is shown once and never cached. */
export function useCreateApiKey() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (body: CreateApiKeyBody) => unwrap(api.POST('/v1/api-keys', { body })),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.apiKeys }),
  })
}

export function useRevokeApiKey() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: number) =>
      unwrap(api.DELETE('/v1/api-keys/{api_key_id}', { params: { path: { api_key_id: id } } })),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.apiKeys }),
  })
}
