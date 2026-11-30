import type { HTMLAttributes, ReactNode } from 'react'
import { Link, type LinkProps } from 'react-router'
import { cx } from '@/shared/lib/cx'
import styles from './Panel.module.css'

export interface PanelProps extends Omit<HTMLAttributes<HTMLElement>, 'title'> {
  title?: ReactNode
  /** Right side of the header: a link, a figure or buttons. */
  aside?: ReactNode
  children?: ReactNode
}

export function Panel({ title, aside, children, className, ...props }: PanelProps) {
  return (
    <section className={cx(styles.panel, className)} {...props}>
      {title || aside ? (
        <div className={styles.head}>
          {typeof title === 'string' ? <h2>{title}</h2> : title}
          {aside}
        </div>
      ) : null}
      {children}
    </section>
  )
}

export function EmptyState({ children }: { children: ReactNode }) {
  return <p className={styles.empty}>{children}</p>
}

/** A whole panel that navigates somewhere (e.g. the net worth card). */
export function PanelLink({ className, ...props }: LinkProps) {
  return <Link className={cx(styles.panel, styles.link, className)} {...props} />
}
