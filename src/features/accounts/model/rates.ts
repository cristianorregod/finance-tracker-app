import type { ExchangeRate } from '@/shared/api/types'
import type { ISODate } from '@/shared/lib/dates'
import { BASE_CURRENCY, type Minor, toMinor } from '@/shared/lib/money'

/**
 * The rate valid on a date: that day's or the most recent previous one, as the API values
 * movements. `rates` come from the API most recent first.
 */
export function rateOn(rates: ExchangeRate[], date: ISODate): ExchangeRate | undefined {
  return rates.find((rate) => rate.date <= date)
}

/** A rate (COP per unit) as base-currency minor units, e.g. "4050.25" → 405025n. */
export function rateToMinor(rate: ExchangeRate): Minor {
  const [whole = '0', fraction = ''] = rate.rate.split('.')
  return toMinor(`${whole}.${fraction.slice(0, 2).padEnd(2, '0')}`, BASE_CURRENCY)
}

/** Convert a foreign amount (minor units) with a rate, rounding half up to base minor units. */
export function convertWithRate(amount: Minor, rate: ExchangeRate): Minor {
  const [whole = '0', fraction = ''] = rate.rate.split('.')
  const scale = 10n ** BigInt(fraction.length)
  const numerator = amount * BigInt(whole + fraction)
  const negative = numerator < 0n
  const absolute = negative ? -numerator : numerator
  const rounded = (absolute + scale / 2n) / scale
  return negative ? -rounded : rounded
}

const RATE_FORMAT = new Intl.NumberFormat('es-CO', { minimumFractionDigits: 0, maximumFractionDigits: 2 })

/** "$ 4.050" or "$ 4.065,32": a rate as pesos per unit, keeping up to two decimals. */
export function formatRate(rate: ExchangeRate): string {
  const minor = rateToMinor(rate)
  return `$\u00a0${RATE_FORMAT.format(Number(minor) / 100)}`
}
