import type { ReactNode } from 'react'
import { cx } from '@/shared/lib/cx'
import styles from './Field.module.css'

interface FieldProps {
  label: string
  children: ReactNode
  hint?: ReactNode
  className?: string
}

/** A labelled form control: the label wraps the control so clicking it focuses the input. */
export function Field({ label, children, hint, className }: FieldProps) {
  return (
    <label className={cx(styles.field, className)}>
      <span className={styles.label}>{label}</span>
      {children}
      {hint ? <span className={styles.hint}>{hint}</span> : null}
    </label>
  )
}

/** Same layout as Field for groups of controls that cannot sit inside a <label>. */
export function FieldGroup({ label, children, hint, className }: FieldProps) {
  return (
    <div role="group" aria-label={label} className={cx(styles.field, className)}>
      <span className={styles.label} aria-hidden="true">
        {label}
      </span>
      {children}
      {hint ? <span className={styles.hint}>{hint}</span> : null}
    </div>
  )
}
