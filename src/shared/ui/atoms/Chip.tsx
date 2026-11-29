import type { ButtonHTMLAttributes, CSSProperties } from 'react'
import { cx } from '@/shared/lib/cx'
import styles from './Chip.module.css'

interface ChipProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'color'> {
  selected?: boolean
  /** Line colour shown as a dot. */
  color?: string
}

/** A toggle pill: filters, frequent categories, accounts. */
export function Chip({ selected = false, color, className, children, type = 'button', ...props }: ChipProps) {
  return (
    <button
      type={type}
      aria-pressed={selected}
      className={cx(styles.chip, className)}
      style={color ? ({ '--c': color } as CSSProperties) : undefined}
      {...props}
    >
      {color ? <i aria-hidden="true" /> : null}
      {children}
    </button>
  )
}
