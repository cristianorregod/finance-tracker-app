import { describeError } from '@/shared/api/errors'
import { useSheetParams } from '@/shared/hooks/useSheetParams'
import { Button } from '@/shared/ui/atoms/Button'
import { PageHeader } from '@/shared/ui/molecules/PageHeader'
import { EmptyState, Panel } from '@/shared/ui/molecules/Panel'
import { showToast } from '@/shared/ui/molecules/toast-store'
import { useAccounts } from '@/features/accounts/api/queries'
import { useArchiveGoal, useCreateGoal, useGoals, useUpdateGoal } from '../api/queries'
import { goalAccounts, goalsSub, goalsTitle, toCreateGoalBody, toUpdateGoalBody } from '../model/goals'
import { GoalCard } from './GoalCard'
import styles from './Goals.module.css'
import { GoalSheet } from './GoalSheet'

const BACK = { to: '/mas', label: 'Más', mobileOnly: true }

/** Metas: savings goals on an account, with progress and the suggested monthly contribution. */
export function GoalsPage() {
  const goals = useGoals()
  const accounts = useAccounts()
  const create = useCreateGoal()
  const update = useUpdateGoal()
  const archive = useArchiveGoal()
  const { params, openSheet, closeSheet } = useSheetParams()
  const add = (
    <Button size="sm" onClick={() => openSheet({ meta: 'nueva' })}>
      + Nueva meta
    </Button>
  )

  if (!goals.data) {
    return (
      <>
        <PageHeader title="Metas" back={BACK} actions={add} />
        <Panel>
          <EmptyState>{goals.error ? describeError(goals.error) : 'Cargando…'}</EmptyState>
        </Panel>
      </>
    )
  }

  const list = goals.data
  const sheet = params.get('meta')
  const editing = sheet && sheet !== 'nueva' ? list.goals.find((goal) => goal.id === Number(sheet)) : undefined
  const choosable = goalAccounts(accounts.data ?? [], list.goals, editing)

  return (
    <>
      <PageHeader
        title={goalsTitle(list)}
        sub={list.goals.length ? goalsSub(list) : undefined}
        back={BACK}
        actions={add}
      />
      {list.goals.length === 0 ? (
        <Panel>
          <EmptyState>
            Aún no tienes metas. Crea una sobre una cuenta de ahorro: avanza con su saldo y te sugiere cuánto aportar
            cada mes.
          </EmptyState>
        </Panel>
      ) : (
        <div className={styles.grid}>
          {list.goals.map((goal) => (
            <GoalCard key={goal.id} goal={goal} onEdit={() => openSheet({ meta: String(goal.id) })} />
          ))}
        </div>
      )}
      <p className={styles.note}>
        Una meta es ahorro en una cuenta, no un fondo: no cubre categorías ni aparece en Presupuestos. Los aportes son
        transferencias a esa cuenta; los rendimientos se ajustan con “Conciliar saldo”.
      </p>
      {sheet === 'nueva' && accounts.data ? (
        <GoalSheet
          accounts={choosable}
          onSubmit={(values, currency) =>
            create
              .mutateAsync(toCreateGoalBody(values, currency))
              .then((goal) => showToast({ message: `Meta “${goal.name}” creada` }))
          }
          onClose={closeSheet}
        />
      ) : null}
      {editing && accounts.data ? (
        <GoalSheet
          key={editing.id}
          goal={editing}
          accounts={choosable}
          onSubmit={(values, currency) =>
            update
              .mutateAsync({ id: editing.id, body: toUpdateGoalBody(values, currency) })
              .then(() => showToast({ message: 'Meta actualizada' }))
          }
          onArchive={() =>
            archive.mutateAsync(editing.id).then(() => showToast({ message: `Meta “${editing.name}” archivada` }))
          }
          onClose={closeSheet}
        />
      ) : null}
    </>
  )
}
