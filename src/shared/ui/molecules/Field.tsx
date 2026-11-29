import type { ReactNode } from 'react'
import { cx } from '@/shared/lib/cx'
import styles from './Field.module.css'

interface FieldProps {
  label: string
  children: ReactNode
  hint?: ReactNode
  /** Validation message, shown below the control (outside the label, so it never renames it). */
  error?: ReactNode
  className?: string
}

/** A labelled form control: the label wraps the control so clicking it focuses the input. */
export function Field({ label, children, hint, error, className }: FieldProps) {
  return (
    <div className={cx(styles.field, className)}>
      <label className={styles.control}>
        <span className={styles.label}>{label}</span>
        {children}
      </label>
      {error ? <span className={styles.error}>{error}</span> : null}
      {hint ? <span className={styles.hint}>{hint}</span> : null}
    </div>
  )
}

/** Same layout as Field for groups of controls that cannot sit inside a <label>. */
export function FieldGroup({ label, children, hint, className }: Omit<FieldProps, 'error'>) {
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
