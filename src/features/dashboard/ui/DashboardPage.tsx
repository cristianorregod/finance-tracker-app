import { useMemo } from 'react'
import { Link } from 'react-router'
import { describeError } from '@/shared/api/errors'
import { useSheetParams } from '@/shared/hooks/useSheetParams'
import { addMonths, formatMonthName, todayISO } from '@/shared/lib/dates'
import { BASE_CURRENCY, formatShort, toMinor } from '@/shared/lib/money'
import { Legend } from '@/shared/ui/molecules/StackBar'
import { PageHeader } from '@/shared/ui/molecules/PageHeader'
import { EmptyState, Panel } from '@/shared/ui/molecules/Panel'
import { useAccounts, useNetWorth } from '@/features/accounts/api/queries'
import { upcomingCardPayments } from '@/features/accounts/model/cards'
import { useCategories } from '@/features/categories/api/queries'
import { groupColor } from '@/features/categories/model/categories'
import { useLookups } from '@/features/transactions/api/lookups'
import { useRecentTransactions } from '@/features/transactions/api/queries'
import { TransactionFeed } from '@/features/transactions/ui/TransactionFeed'
import { useCashFlow, useMovementsInRange, useSpending } from '../api/queries'
import { cumulativeSpending, monthlyFlows, monthWindow, spendingHeadline } from '../model/month'
import { CashFlowChart } from './CashFlowChart'
import styles from './Dashboard.module.css'
import { Kpis, NetWorthCard, SpendingByGroup, UpcomingPayments } from './DashboardSections'
import { PaceChart } from './PaceChart'

/** Inicio: this month against the same point last month, net worth and what comes next. */
export function DashboardPage() {
  const period = useMemo(() => monthWindow(todayISO()), [])
  const spending = useSpending(period.monthStart, period.today)
  const previousSpending = useSpending(period.previousStart, period.previousSameDay)
  const movements = useMovementsInRange(period.previousStart, period.today)
  const cashFlow = useCashFlow(addMonths(period.monthStart, -5), period.today)
  const netWorth = useNetWorth()
  const accounts = useAccounts()
  const categories = useCategories()
  const recent = useRecentTransactions(20)
  const { lookups } = useLookups()
  const { openSheet } = useSheetParams()

  const spent = spending.data ? toMinor(spending.data.total, BASE_CURRENCY) : null
  const previous = previousSpending.data ? toMinor(previousSpending.data.total, BASE_CURRENCY) : null
  const flows = cashFlow.data ? monthlyFlows(cashFlow.data) : []
  const thisMonth = flows.at(-1)
  const monthName = formatMonthName(period.today)
  const previousMonthName = formatMonthName(period.previousStart).toLowerCase()

  const title = spent !== null && previous !== null ? spendingHeadline(spent, previous) : monthName
  const sub = `${monthName} · día ${period.day} de ${period.days}. Comparado con el 1 al ${Math.min(period.day, period.previousDays)} de ${previousMonthName}.`

  const current = movements.data ? cumulativeSpending(movements.data, period.monthStart, period.day) : null
  const before = movements.data ? cumulativeSpending(movements.data, period.previousStart, period.previousDays) : null
  const groupColors = useMemo(() => {
    const byId = new Map((categories.data ?? []).map((group) => [group.id, groupColor(group)]))
    return (id: number, name: string) => byId.get(id) ?? groupColor({ id, name, color: null })
  }, [categories.data])

  const kpis = [
    { label: 'Gastado', value: spent !== null ? formatShort(spent) : '…', note: 'este mes' },
    { label: 'Mes pasado', value: previous !== null ? formatShort(previous) : '…', note: `al día ${period.day}` },
    { label: 'Ingresos', value: thisMonth ? formatShort(thisMonth.income) : '…', note: 'este mes' },
    {
      label: 'Flujo neto',
      value: thisMonth ? formatShort(thisMonth.net) : '…',
      note: 'ingresos − gastos',
      bad: thisMonth ? thisMonth.net < 0n : false,
    },
  ]

  return (
    <>
      <PageHeader title={title} sub={sub} moreTo="/mas" />
      <div className={styles.dash}>
        <div className={styles.col}>
          <Panel
            className={styles.o1}
            title="Ritmo del mes"
            aside={
              <Legend
                items={[
                  { key: 'now', label: 'Este mes', color: 'var(--blue)' },
                  { key: 'before', label: 'Mes pasado', dashed: true },
                ]}
              />
            }
          >
            {movements.error ? (
              <EmptyState>{describeError(movements.error)}</EmptyState>
            ) : current && before ? (
              <PaceChart current={current} previous={before} days={period.days} monthStart={period.monthStart} />
            ) : (
              <EmptyState>Cargando…</EmptyState>
            )}
          </Panel>
          <Kpis className={styles.o2} items={kpis} />
          <Panel
            className={styles.o7}
            title="Ingresos y gastos por mes"
            aside={
              <Legend
                items={[
                  { key: 'in', label: 'Ingresos', color: 'var(--green)' },
                  { key: 'out', label: 'Gastos', color: 'var(--ink)' },
                ]}
              />
            }
          >
            {cashFlow.error ? <EmptyState>{describeError(cashFlow.error)}</EmptyState> : <CashFlowChart months={flows} />}
          </Panel>
          <Panel className={styles.o5} title="Últimos movimientos" aside={<Link to="/movimientos">Ver todos</Link>}>
            {recent.data && recent.data.length === 0 ? (
              <EmptyState>Aún no hay movimientos. Usa + para registrar el primero.</EmptyState>
            ) : (
              <TransactionFeed
                transactions={recent.data ?? []}
                lookups={lookups}
                byDay={false}
                limit={6}
                onOpen={(item) => openSheet({ tx: String(item.members[0]?.id) })}
              />
            )}
          </Panel>
        </div>
        <div className={styles.col}>
          <NetWorthCard className={styles.o6} netWorth={netWorth.data} />
          <UpcomingPayments className={styles.o4} payments={upcomingCardPayments(accounts.data ?? [], period.today)} />
          {spending.data ? (
            <SpendingByGroup
              className={styles.o3}
              groups={spending.data.groups}
              total={spent ?? 0n}
              colorOf={groupColors}
            />
          ) : null}
        </div>
      </div>
    </>
  )
}
