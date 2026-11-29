import { queryOptions, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '@/shared/api/client'
import { unwrap } from '@/shared/api/errors'
import { endSession, getRefreshToken, startSession } from '@/shared/api/session'
import { useSessionStatus } from './session'

export const meQuery = queryOptions({
  queryKey: ['me'],
  queryFn: () => unwrap(api.GET('/v1/me')),
  staleTime: 5 * 60_000,
})

export function useMe() {
  const status = useSessionStatus()
  return useQuery({ ...meQuery, enabled: status === 'authenticated' })
}

export interface Credentials {
  email: string
  password: string
}

export function useLogin() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (credentials: Credentials) => {
      const tokens = await unwrap(api.POST('/v1/auth/login', { body: credentials }))
      startSession(tokens)
      await queryClient.prefetchQuery(meQuery)
    },
  })
}

export function useLogout() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async () => {
      const refreshToken = getRefreshToken()
      if (refreshToken) {
        // Best effort: the session ends locally even if the API cannot be reached.
        await api.POST('/v1/auth/logout', { body: { refresh_token: refreshToken } }).catch(() => undefined)
      }
    },
    onSettled: () => {
      endSession()
      queryClient.clear()
    },
  })
}
