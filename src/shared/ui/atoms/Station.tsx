import type { CSSProperties } from 'react'
import { cx } from '@/shared/lib/cx'
import styles from './Station.module.css'

interface StationProps {
  color: string
  variant?: 'default' | 'transfer' | 'split'
  /** Second line colour for split purchases. */
  color2?: string
}

export function Station({ color, variant = 'default', color2 }: StationProps) {
  const style = { '--c': color, '--c2': color2 ?? color } as CSSProperties
  return (
    <span
      aria-hidden="true"
      className={cx(styles.station, variant === 'transfer' && styles.transfer, variant === 'split' && styles.split)}
      style={style}
    />
  )
}
