import type { ReactNode } from 'react'
import { cx } from '@/shared/lib/cx'
import { type CurrencyCode, formatMoney, type Minor } from '@/shared/lib/money'
import styles from './Amount.module.css'

type Sign = 'none' | 'minus' | 'plus' | 'auto'
type Tone = 'default' | 'pos' | 'neg' | 'muted'

interface AmountProps {
  minor: Minor
  currency: CurrencyCode
  /** "minus"/"plus" force a sign; "auto" uses the amount's own sign. */
  sign?: Sign
  tone?: Tone
  /** Second, smaller line (e.g. "≈ $ 52.600"). */
  secondary?: ReactNode
  className?: string
}

const MINUS = '−'

export function Amount({ minor, currency, sign = 'none', tone = 'default', secondary, className }: AmountProps) {
  const prefix =
    sign === 'minus' ? MINUS : sign === 'plus' ? '+' : sign === 'auto' && minor < 0n ? MINUS : ''
  return (
    <span
      className={cx(
        styles.amount,
        tone === 'pos' && styles.pos,
        tone === 'neg' && styles.neg,
        tone === 'muted' && styles.muted,
        className,
      )}
    >
      {prefix}
      {formatMoney(minor, currency)}
      {secondary ? <small>{secondary}</small> : null}
    </span>
  )
}
