import { describeError } from '@/shared/api/errors'
import { PageHeader } from '@/shared/ui/molecules/PageHeader'
import { EmptyState, Panel } from '@/shared/ui/molecules/Panel'
import { useBudgetStatus } from '../api/queries'
import { periodLabel } from '../model/period'

/** Presupuestos: the budget of the current period. */
export function BudgetsPage() {
  const status = useBudgetStatus()
  const period = status.data?.period
  return (
    <>
      <PageHeader
        title="Presupuestos"
        sub={period ? `${periodLabel(period.starts_on, period.ends_on)} · día ${period.day} de ${period.days}` : undefined}
        moreTo="/mas"
      />
      <Panel>
        <EmptyState>{status.error ? describeError(status.error) : 'Cargando…'}</EmptyState>
      </Panel>
    </>
  )
}
