import { queryOptions, useQuery } from '@tanstack/react-query'
import { api } from '@/shared/api/client'
import { unwrap } from '@/shared/api/errors'
import { queryKeys } from '@/shared/api/query-keys'
import { addDays, todayISO } from '@/shared/lib/dates'

/** About a year of rates is enough to value any recent movement and list the latest ones. */
const HISTORY_DAYS = 400

export const exchangeRatesQuery = (currency: string) =>
  queryOptions({
    queryKey: [...queryKeys.exchangeRates, currency],
    queryFn: () =>
      unwrap(
        api.GET('/v1/exchange-rates', {
          params: { query: { currency, from: addDays(todayISO(), -HISTORY_DAYS) } },
        }),
      ),
    staleTime: 10 * 60_000,
  })

/** Rates of a currency, most recent first. */
export function useExchangeRates(currency = 'USD') {
  return useQuery(exchangeRatesQuery(currency))
}
