/**
 * Exact money handling.
 *
 * The API exchanges amounts as decimal strings ("45000", "12.50"). Every amount in the app
 * is an integer number of minor units (`bigint`), so sums never touch floats. Floats only
 * appear when scaling a chart or formatting an approximate figure for display.
 */

export type Minor = bigint
export type CurrencyCode = string

export const BASE_CURRENCY: CurrencyCode = 'COP'

/** Minor-unit digits per currency (ISO 4217 exponent). COP and USD both use 2. */
const EXPONENTS: Record<string, number> = { COP: 2, USD: 2 }
/** Decimals a person types for each currency: whole pesos, cents for dollars. */
const INPUT_DECIMALS: Record<string, number> = { COP: 0, USD: 2 }

const NBSP = '\u00a0'
const MINUS = '−'
const NF0 = new Intl.NumberFormat('es-CO', { maximumFractionDigits: 0 })
const DECIMAL_PATTERN = /^(-?)(\d+)(?:\.(\d+))?$/

export function exponentOf(currency: CurrencyCode): number {
  return EXPONENTS[currency] ?? 2
}

const pow10 = (n: number): bigint => 10n ** BigInt(n)

/** Integer division rounding half away from zero. */
function divRound(numerator: bigint, denominator: bigint): bigint {
  const negative = numerator < 0n !== denominator < 0n
  const n = numerator < 0n ? -numerator : numerator
  const d = denominator < 0n ? -denominator : denominator
  const quotient = (n + d / 2n) / d
  return negative ? -quotient : quotient
}

const abs = (value: bigint): bigint => (value < 0n ? -value : value)

/** Parse an API decimal string ("45000", "-12.50") into minor units. */
export function toMinor(decimal: string, currency: CurrencyCode = BASE_CURRENCY): Minor {
  const match = DECIMAL_PATTERN.exec(decimal.trim())
  if (!match) throw new Error(`Invalid decimal amount: ${decimal}`)
  const [, sign = '', whole = '0', fraction = ''] = match
  const exponent = exponentOf(currency)
  if (fraction.length > exponent && /[1-9]/.test(fraction.slice(exponent))) {
    throw new Error(`Too many decimals for ${currency}: ${decimal}`)
  }
  const minor = BigInt(whole + fraction.slice(0, exponent).padEnd(exponent, '0'))
  return sign === '-' ? -minor : minor
}

/** Format minor units as an API decimal string: "45000", or "12.50" when there is a fraction. */
export function toDecimalString(minor: Minor, currency: CurrencyCode = BASE_CURRENCY): string {
  const exponent = exponentOf(currency)
  const unit = pow10(exponent)
  const sign = minor < 0n ? '-' : ''
  const value = abs(minor)
  const whole = value / unit
  const fraction = value % unit
  if (fraction === 0n) return `${sign}${whole}`
  return `${sign}${whole}.${fraction.toString().padStart(exponent, '0')}`
}

export function sumMinor(values: Iterable<Minor>): Minor {
  let total = 0n
  for (const value of values) total += value
  return total
}

/** Absolute amount for display: "$ 1.250.000" (whole pesos) or "US$ 12,99". */
export function formatMoney(minor: Minor, currency: CurrencyCode = BASE_CURRENCY): string {
  const exponent = exponentOf(currency)
  const value = abs(minor)
  if (currency === 'COP') {
    return `$${NBSP}${NF0.format(divRound(value, pow10(exponent)))}`
  }
  const cents = divRound(value, pow10(exponent - 2))
  const prefix = currency === 'USD' ? 'US$' : currency
  return `${prefix}${NBSP}${NF0.format(cents / 100n)},${(cents % 100n).toString().padStart(2, '0')}`
}

/** Like formatMoney, with a typographic minus for negative amounts. */
export function formatSigned(minor: Minor, currency: CurrencyCode = BASE_CURRENCY): string {
  return (minor < 0n ? MINUS : '') + formatMoney(minor, currency)
}

/** Compact base-currency figure for charts and KPIs: "1,25 M", "45 mil", "850". */
export function formatShort(minor: Minor, currency: CurrencyCode = BASE_CURRENCY): string {
  const sign = minor < 0n ? MINUS : ''
  const units = Number(abs(minor)) / 10 ** exponentOf(currency)
  if (units >= 1e6) {
    const digits = units >= 1e7 ? 1 : 2
    return `${sign}${(units / 1e6).toLocaleString('es-CO', { maximumFractionDigits: digits })} M`
  }
  if (units >= 1e3) return `${sign}${NF0.format(Math.round(units / 1e3))} mil`
  return `${sign}${NF0.format(Math.round(units))}`
}

/** Value to prefill an amount field with: "1.250.000" for COP, "12,99" for USD. */
export function formatAmountInput(minor: Minor, currency: CurrencyCode = BASE_CURRENCY): string {
  const decimals = INPUT_DECIMALS[currency] ?? 2
  const exponent = exponentOf(currency)
  const value = divRound(abs(minor), pow10(exponent - decimals))
  if (decimals === 0) return NF0.format(value)
  const unit = pow10(decimals)
  return `${NF0.format(value / unit)},${(value % unit).toString().padStart(decimals, '0')}`
}

const THOUSANDS_PATTERN = /^\d{1,3}(\.\d{3})+(,\d+)?$/
const PLAIN_NUMBER_PATTERN = /^(\d*)(?:\.(\d*))?$/
const MAX_DIGITS = 18

/**
 * Parse what a person types into an amount, in minor units ("45k", "1.250.000", "12,99",
 * "2,5 millones", "$ 80.000", "US$ 12,99"). Ported from the prototype's parseAmt.
 *
 * - `k`/`mil` multiply by a thousand, `m`/`millones` by a million.
 * - Dots grouped in threes are thousands separators; otherwise a comma or dot is the
 *   decimal mark.
 * - COP rounds to whole pesos and USD to cents (half up).
 *
 * Returns null when the text is not a number.
 */
export function parseAmount(input: string | null | undefined, currency: CurrencyCode): Minor | null {
  if (input == null) return null
  let text = String(input).trim().toLowerCase().replace(/us|\$|\s/g, '')
  if (!text) return null

  let multiplier = 0
  if (/(k|mil)$/.test(text)) {
    multiplier = 3
    text = text.replace(/(k|mil)$/, '')
  } else if (/(m|millones)$/.test(text)) {
    multiplier = 6
    text = text.replace(/(m|millones)$/, '')
  }

  text = THOUSANDS_PATTERN.test(text)
    ? text.replace(/\./g, '').replace(',', '.')
    : text.replace(',', '.')

  const match = PLAIN_NUMBER_PATTERN.exec(text)
  if (!match) return null
  const [, whole = '', fraction = ''] = match
  const digits = whole + fraction
  if (!digits || digits.length > MAX_DIGITS) return null

  const decimals = INPUT_DECIMALS[currency] ?? 2
  const exponent = exponentOf(currency)
  const scaled = BigInt(digits) * pow10(multiplier + decimals)
  const rounded = divRound(scaled, pow10(fraction.length))
  return rounded * pow10(exponent - decimals)
}

/** parseAmount as an API decimal string, or null. */
export function parseAmountToDecimal(
  input: string | null | undefined,
  currency: CurrencyCode,
): string | null {
  const minor = parseAmount(input, currency)
  return minor === null ? null : toDecimalString(minor, currency)
}

/**
 * Pesos per dollar implied by the two legs of a cross-currency transfer, in COP minor units
 * (e.g. 2.025.000 COP for 500 USD → 4.050 COP per USD). Null when it cannot be computed.
 */
export function impliedRate(
  amount: Minor,
  currency: CurrencyCode,
  toAmount: Minor,
  toCurrency: CurrencyCode,
): Minor | null {
  if (amount <= 0n || toAmount <= 0n || currency === toCurrency) return null
  const fromIsBase = currency === BASE_CURRENCY
  const base = fromIsBase ? amount : toAmount
  const foreign = fromIsBase ? toAmount : amount
  const foreignCurrency = fromIsBase ? toCurrency : currency
  // base / foreign, rescaled so the result is in base minor units per one foreign unit.
  return divRound(base * pow10(exponentOf(foreignCurrency)), foreign)
}

/** Base-currency value per one foreign unit from an entry and its base amount. */
export function rateFromEntry(amount: Minor, currency: CurrencyCode, amountBase: Minor): Minor | null {
  if (amount === 0n) return null
  return divRound(abs(amountBase) * pow10(exponentOf(currency)), abs(amount))
}
