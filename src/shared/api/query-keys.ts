import type { QueryClient } from '@tanstack/react-query'

/** Roots of every query key, so features can invalidate each other's data without coupling. */
export const queryKeys = {
  me: ['me'] as const,
  accounts: ['accounts'] as const,
  netWorth: ['net-worth'] as const,
  categories: ['categories'] as const,
  transactions: ['transactions'] as const,
  reports: ['reports'] as const,
  exchangeRates: ['exchange-rates'] as const,
  apiKeys: ['api-keys'] as const,
}

/** Everything a new, edited or deleted movement can change. */
export function invalidateLedger(queryClient: QueryClient): Promise<void> {
  return Promise.all([
    queryClient.invalidateQueries({ queryKey: queryKeys.transactions }),
    queryClient.invalidateQueries({ queryKey: queryKeys.accounts }),
    queryClient.invalidateQueries({ queryKey: queryKeys.netWorth }),
    queryClient.invalidateQueries({ queryKey: queryKeys.reports }),
  ]).then(() => undefined)
}
