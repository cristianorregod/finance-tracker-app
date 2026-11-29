import type { CSSProperties, ReactNode } from 'react'
import { cx } from '@/shared/lib/cx'
import styles from './StackBar.module.css'

export interface StackSegment {
  key: string | number
  label: string
  color: string
  /** Share of the full bar, 0..1. */
  ratio: number
}

/** One bar split into coloured segments (metro lines side by side). */
export function StackBar({ segments, label }: { segments: StackSegment[]; label: string }) {
  return (
    <div className={styles.stackbar} role="img" aria-label={label}>
      {segments
        .filter((segment) => segment.ratio > 0)
        .map((segment) => (
          <b
            key={segment.key}
            title={segment.label}
            style={{ '--c': segment.color, width: `${Math.min(1, segment.ratio) * 100}%` } as CSSProperties}
          />
        ))}
    </div>
  )
}

export interface LegendItem {
  key: string | number
  label: ReactNode
  color?: string
  dashed?: boolean
}

export function Legend({ items, className }: { items: LegendItem[]; className?: string }) {
  return (
    <div className={cx(styles.legend, className)}>
      {items.map((item) => (
        <span key={item.key}>
          <i className={item.dashed ? styles.dashed : undefined} style={{ '--c': item.color } as CSSProperties} />
          {item.label}
        </span>
      ))}
    </div>
  )
}
