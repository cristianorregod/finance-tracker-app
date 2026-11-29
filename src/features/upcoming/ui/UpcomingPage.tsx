import { PageHeader } from '@/shared/ui/molecules/PageHeader'
import { useUpcoming } from '../api/queries'
import { upcomingSummary } from '../model/upcoming'
import styles from './Upcoming.module.css'
import { UpcomingPayments } from './UpcomingPayments'

interface UpcomingPageProps {
  onPayCard?: (cardId: number) => void
}

/** Próximos pagos: everything due in the next 30 days, overdue first. */
export function UpcomingPage({ onPayCard }: UpcomingPageProps) {
  const upcoming = useUpcoming()
  return (
    <>
      <PageHeader
        title="Próximos pagos"
        sub={upcoming.data ? upcomingSummary(upcoming.data.items) : undefined}
        back={{ to: '/mas', label: 'Más', mobileOnly: true }}
      />
      <UpcomingPayments onPayCard={onPayCard} />
      <p className={styles.note}>
        Los pagos recurrentes se calculan de sus plantillas y nada queda pendiente en el libro. Las tarjetas muestran
        el pago estimado de su último extracto.
      </p>
    </>
  )
}
