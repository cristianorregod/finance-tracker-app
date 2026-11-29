import type { ReactNode } from 'react'
import { cx } from '@/shared/lib/cx'
import styles from './KeyValue.module.css'

/** A label and its value on one line, separated by a hairline from the next. */
export function KeyValue({ label, children, className }: { label: ReactNode; children: ReactNode; className?: string }) {
  return (
    <div className={cx(styles.kv, className)}>
      <span>{label}</span>
      <b>{children}</b>
    </div>
  )
}
