import { type ReactNode, useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { IconButton } from '../atoms/Button'
import { Icon } from '../atoms/Icon'
import styles from './Sheet.module.css'

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'

interface SheetProps {
  /** Accessible name of the dialog. */
  label: string
  onClose: () => void
  children: ReactNode
}

/**
 * Modal bottom sheet (centered dialog on wide screens). Traps focus, closes on Escape or
 * scrim click, locks page scroll and gives focus back to the opener when it closes.
 * Focus goes to the first element marked `data-autofocus`, else the first focusable one.
 */
export function Sheet({ label, onClose, children }: SheetProps) {
  const cardRef = useRef<HTMLDivElement>(null)
  const onCloseRef = useRef(onClose)

  useEffect(() => {
    onCloseRef.current = onClose
  })

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null
    const card = cardRef.current
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const target =
      card?.querySelector<HTMLElement>('[data-autofocus]') ??
      card?.querySelector<HTMLElement>(FOCUSABLE) ??
      card
    target?.focus({ preventScroll: true })

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation()
        onCloseRef.current()
        return
      }
      if (event.key !== 'Tab' || !card) return
      const items = Array.from(card.querySelectorAll<HTMLElement>(FOCUSABLE))
      const first = items[0]
      const last = items[items.length - 1]
      if (!first || !last) return
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault()
        first.focus()
      }
    }
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('keydown', onKeyDown)
      document.body.style.overflow = previousOverflow
      if (opener && document.contains(opener)) opener.focus({ preventScroll: true })
    }
  }, [])

  return createPortal(
    <div className={styles.sheet}>
      <div className={styles.scrim} onClick={() => onCloseRef.current()} aria-hidden="true" />
      <div ref={cardRef} className={styles.card} role="dialog" aria-modal="true" aria-label={label} tabIndex={-1}>
        {children}
      </div>
    </div>,
    document.body,
  )
}

interface SheetHeaderProps {
  children: ReactNode
  onClose: () => void
}

/** Title row with the close button. */
export function SheetHeader({ children, onClose }: SheetHeaderProps) {
  return (
    <div className={styles.head}>
      {children}
      <IconButton label="Cerrar" onClick={onClose}>
        <Icon name="x" size={20} />
      </IconButton>
    </div>
  )
}
