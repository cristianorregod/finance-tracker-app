import { DashboardPage } from '@/features/dashboard/ui/DashboardPage'
import { UpcomingPage } from '@/features/upcoming/ui/UpcomingPage'
import { UpcomingPayments } from '@/features/upcoming/ui/UpcomingPayments'
import { useOpenEntry } from './useOpenEntry'

/** Inicio, with the upcoming payments panel (its card payments open the capture sheet). */
export function DashboardRoute() {
  const { payCard } = useOpenEntry()
  return <DashboardPage upcoming={<UpcomingPayments limit={6} onPayCard={(cardId) => payCard(cardId)} />} />
}

export function UpcomingRoute() {
  const { payCard } = useOpenEntry()
  return <UpcomingPage onPayCard={(cardId) => payCard(cardId)} />
}
