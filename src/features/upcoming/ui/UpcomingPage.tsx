import { ButtonLink } from '@/shared/ui/atoms/Button'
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
        actions={
          <ButtonLink size="sm" to="/recurrentes">
            Plantillas
          </ButtonLink>
        }
      />
      <UpcomingPayments onPayCard={onPayCard} />
      <p className={styles.note}>
        Nada queda pendiente en el libro: “Confirmar” registra el movimiento real con un toque (puedes cambiar el monto
        y la fecha tocando el nombre), “Es este” lo vincula con uno que ya registraste y “Omitir” lo salta. Las tarjetas
        muestran el pago estimado de su último extracto.
      </p>
    </>
  )
}
