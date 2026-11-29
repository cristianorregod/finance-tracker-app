import type { ReactNode } from 'react'
import { cx } from '@/shared/lib/cx'
import styles from './Pill.module.css'

export function Pill({ children, className }: { children: ReactNode; className?: string }) {
  return <span className={cx(styles.pill, className)}>{children}</span>
}
