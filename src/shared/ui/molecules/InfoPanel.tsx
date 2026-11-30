import { type ReactNode, useId, useState } from 'react'
import { Icon } from '@/shared/ui/atoms/Icon'
import styles from './InfoPanel.module.css'
import { Panel, type PanelProps } from './Panel'

interface InfoPanelProps extends Omit<PanelProps, 'aside'> {
  /** Accessible name of the info toggle, e.g. "Qué es un fondo". */
  infoLabel: string
  /** The explanatory note, shown under the header while the toggle is open. */
  info: ReactNode
}

/** A panel whose explanatory note hides behind an info toggle in its header. */
export function InfoPanel({ infoLabel, info, children, ...props }: InfoPanelProps) {
  const [open, setOpen] = useState(false)
  const noteId = useId()
  return (
    <Panel
      {...props}
      aside={
        <button
          type="button"
          className={styles.toggle}
          aria-label={infoLabel}
          title={infoLabel}
          aria-expanded={open}
          aria-controls={noteId}
          onClick={() => setOpen((value) => !value)}
        >
          <Icon name="info" size={20} />
        </button>
      }
    >
      <div id={noteId} className={styles.note} hidden={!open}>
        {info}
      </div>
      {children}
    </Panel>
  )
}
