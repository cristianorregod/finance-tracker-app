import type { CSSProperties } from 'react'
import styles from './Track.module.css'

interface TrackProps {
  /** 0..1 */
  ratio: number
  color: string
  label: string
}

/** A thin progress line (card usage, …). */
export function Track({ ratio, color, label }: TrackProps) {
  const percent = Math.max(0, Math.min(1, ratio)) * 100
  return (
    <div
      className={styles.track}
      style={{ '--c': color } as CSSProperties}
      role="meter"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(percent)}
    >
      <b className={styles.fill} style={{ width: `${percent}%` }} />
    </div>
  )
}
