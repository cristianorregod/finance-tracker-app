import type { Goal } from '@/shared/api/types'
import { cx } from '@/shared/lib/cx'
import { Button } from '@/shared/ui/atoms/Button'
import { Pill } from '@/shared/ui/atoms/Pill'
import { KeyValue } from '@/shared/ui/molecules/KeyValue'
import { Panel } from '@/shared/ui/molecules/Panel'
import { goalView, STATIONS } from '../model/goals'
import styles from './Goals.module.css'

interface GoalCardProps {
  goal: Goal
  onEdit?: () => void
}

/** A goal as a line with stations at 25, 50, 75 and 100 %. */
export function GoalCard({ goal, onEdit }: GoalCardProps) {
  const view = goalView(goal)
  return (
    <Panel
      aria-label={goal.name}
      title={
        <h2 className={styles.head}>
          {goal.name}
          {view.status ? (
            <Pill className={goal.status === 'overdue' ? styles.overdue : styles.status}>{view.status}</Pill>
          ) : null}
        </h2>
      }
      aside={
        onEdit ? (
          <Button size="sm" onClick={onEdit} aria-label={`Editar ${goal.name}`}>
            Editar
          </Button>
        ) : undefined
      }
    >
      <p className={styles.big}>{view.percent} %</p>
      <div
        className={styles.track}
        role="meter"
        aria-label={`Avance de ${goal.name}`}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={view.percent}
      >
        <b style={{ width: `${view.percent}%` }} />
        {STATIONS.map((station) => (
          <i key={station} className={cx(view.percent >= station && styles.reached)} style={{ left: `${station}%` }} />
        ))}
      </div>
      <KeyValue label="Ahorrado">{view.saved}</KeyValue>
      <KeyValue label="Meta">{view.target}</KeyValue>
      <KeyValue label="Aporte sugerido">{view.suggested}</KeyValue>
      <KeyValue label="Aportado este periodo">{view.contributed}</KeyValue>
      <p className={styles.note}>{view.note}</p>
    </Panel>
  )
}
