import { queryOptions, useQuery } from '@tanstack/react-query'
import { api } from '@/shared/api/client'
import { unwrap } from '@/shared/api/errors'
import { queryKeys } from '@/shared/api/query-keys'

/** Active loans with installments paid by calendar, the month check and the monthly total. */
export const loansQuery = queryOptions({
  queryKey: [...queryKeys.loans, 'list'],
  queryFn: () => unwrap(api.GET('/v1/loans')),
})

export function useLoans() {
  return useQuery(loansQuery)
}
