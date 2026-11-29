import { describeError } from '@/shared/api/errors'
import { PageHeader } from '@/shared/ui/molecules/PageHeader'
import { EmptyState, Panel } from '@/shared/ui/molecules/Panel'
import { useGoals } from '../api/queries'
import { goalsSub, goalsTitle } from '../model/goals'
import { GoalCard } from './GoalCard'
import styles from './Goals.module.css'

const BACK = { to: '/mas', label: 'Más', mobileOnly: true }

/** Metas: savings goals on an account, with progress and the suggested monthly contribution. */
export function GoalsPage() {
  const goals = useGoals()

  if (!goals.data) {
    return (
      <>
        <PageHeader title="Metas" back={BACK} />
        <Panel>
          <EmptyState>{goals.error ? describeError(goals.error) : 'Cargando…'}</EmptyState>
        </Panel>
      </>
    )
  }

  const list = goals.data
  return (
    <>
      <PageHeader title={goalsTitle(list)} sub={list.goals.length ? goalsSub(list) : undefined} back={BACK} />
      {list.goals.length === 0 ? (
        <Panel>
          <EmptyState>Aún no tienes metas.</EmptyState>
        </Panel>
      ) : (
        <div className={styles.grid}>
          {list.goals.map((goal) => (
            <GoalCard key={goal.id} goal={goal} />
          ))}
        </div>
      )}
      <p className={styles.note}>
        Una meta es ahorro en una cuenta, no un fondo: no cubre categorías ni aparece en Presupuestos. Los aportes son
        transferencias a esa cuenta; los rendimientos se ajustan con “Conciliar saldo”.
      </p>
    </>
  )
}
