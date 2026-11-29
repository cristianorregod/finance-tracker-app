import { QueryClientProvider, type QueryClient } from '@tanstack/react-query'
import { type ReactNode, useEffect, useState } from 'react'
import { bootstrapSession, initSessionStatus, subscribeSession, getSessionStatus } from '@/shared/api/session'
import { createQueryClient } from './query-client'

interface AppProvidersProps {
  children: ReactNode
  queryClient?: QueryClient
}

export function AppProviders({ children, queryClient }: AppProvidersProps) {
  const [client] = useState(() => {
    initSessionStatus()
    return queryClient ?? createQueryClient()
  })

  useEffect(() => {
    void bootstrapSession()
    // Another person may sign in next: drop every cached response when the session ends.
    return subscribeSession(() => {
      if (getSessionStatus() === 'anonymous') client.clear()
    })
  }, [client])

  return <QueryClientProvider client={client}>{children}</QueryClientProvider>
}
