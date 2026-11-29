import { describeError } from '@/shared/api/errors'
import type { ExchangeRate } from '@/shared/api/types'
import { formatDayWithYear } from '@/shared/lib/dates'
import { KeyValue } from '@/shared/ui/molecules/KeyValue'
import { EmptyState, Panel } from '@/shared/ui/molecules/Panel'
import { formatRate } from '@/features/accounts/model/rates'
import styles from './MorePage.module.css'

const SOURCE_LABELS: Record<ExchangeRate['source'], string> = { trm: 'TRM oficial', manual: 'manual' }

interface ExchangeRatesPanelProps {
  rates?: ExchangeRate[]
  error: unknown
  limit?: number
}

/** The latest USD rates (read-only: an administrator loads them in the API). */
export function ExchangeRatesPanel({ rates, error, limit = 8 }: ExchangeRatesPanelProps) {
  return (
    <Panel title="Tasas de cambio">
      {error ? (
        <EmptyState>{describeError(error)}</EmptyState>
      ) : !rates ? (
        <EmptyState>Cargando…</EmptyState>
      ) : rates.length === 0 ? (
        <EmptyState>Aún no hay tasas registradas.</EmptyState>
      ) : (
        rates.slice(0, limit).map((rate) => (
          <KeyValue
            key={`${rate.currency}-${rate.date}`}
            label={
              <>
                {rate.currency} · {formatDayWithYear(rate.date)} <span className="muted small">({SOURCE_LABELS[rate.source]})</span>
              </>
            }
          >
            {formatRate(rate)}
          </KeyValue>
        ))
      )}
      <p className={styles.note}>
        Pesos por dólar. Los movimientos en dólares se valoran con la tasa de su fecha y el patrimonio con la más
        reciente.
      </p>
    </Panel>
  )
}
