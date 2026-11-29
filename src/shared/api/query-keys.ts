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
  budgetSettings: ['budget-settings'] as const,
  goals: ['goals'] as const,
  loans: ['loans'] as const,
  recurrences: ['recurrences'] as const,
}

/**
 * Everything a new, edited or deleted movement can change: balances, reports (budget status,
 * funds, card statements, upcoming payments), goals (saved = balance) and loans (whether the
 * month's installment is registered).
 */
export function invalidateLedger(queryClient: QueryClient): Promise<void> {
  return Promise.all([
    queryClient.invalidateQueries({ queryKey: queryKeys.transactions }),
    queryClient.invalidateQueries({ queryKey: queryKeys.accounts }),
    queryClient.invalidateQueries({ queryKey: queryKeys.netWorth }),
    queryClient.invalidateQueries({ queryKey: queryKeys.reports }),
    queryClient.invalidateQueries({ queryKey: queryKeys.goals }),
    queryClient.invalidateQueries({ queryKey: queryKeys.loans }),
  ]).then(() => undefined)
}

/**
 * Everything a planning write (budget lines and settings, fund links, goals, loans, recurrence
 * templates) can change. Planning never touches the ledger, so balances stay as they are.
 */
export function invalidatePlanning(queryClient: QueryClient): Promise<void> {
  return Promise.all([
    queryClient.invalidateQueries({ queryKey: queryKeys.reports }),
    queryClient.invalidateQueries({ queryKey: queryKeys.budgetSettings }),
    queryClient.invalidateQueries({ queryKey: queryKeys.goals }),
    queryClient.invalidateQueries({ queryKey: queryKeys.loans }),
    queryClient.invalidateQueries({ queryKey: queryKeys.recurrences }),
  ]).then(() => undefined)
}
