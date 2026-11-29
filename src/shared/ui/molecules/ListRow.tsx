import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { cx } from '@/shared/lib/cx'
import styles from './ListRow.module.css'

interface ListRowProps {
  leading: ReactNode
  title: ReactNode
  meta?: ReactNode
  trailing?: ReactNode
  /** Navigates when set; otherwise the row is a button when onClick is set. */
  to?: string
  onClick?: () => void
  className?: string
}

/** Station · title and meta · amount: the row used by movements and accounts. */
export function ListRow({ leading, title, meta, trailing, to, onClick, className }: ListRowProps) {
  const content = (
    <>
      {leading}
      <span className={styles.main}>
        <span className={styles.title}>{title}</span>
        {meta ? <span className={styles.meta}>{meta}</span> : null}
      </span>
      {trailing}
    </>
  )
  if (to) {
    return (
      <Link to={to} className={cx(styles.row, className)}>
        {content}
      </Link>
    )
  }
  if (onClick) {
    return (
      <button type="button" onClick={onClick} className={cx(styles.row, className)}>
        {content}
      </button>
    )
  }
  return <div className={cx(styles.row, className)}>{content}</div>
}

export function RowList({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cx(styles.list, className)}>{children}</div>
}
