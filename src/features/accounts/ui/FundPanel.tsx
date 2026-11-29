import type { FundCategory, FundReportItem } from '@/shared/api/types'
import { formatDayMonth } from '@/shared/lib/dates'
import { BASE_CURRENCY, formatMoney, type Minor, toMinor } from '@/shared/lib/money'
import { Button } from '@/shared/ui/atoms/Button'
import { Pill } from '@/shared/ui/atoms/Pill'
import { KeyValue } from '@/shared/ui/molecules/KeyValue'
import { EmptyState, Panel } from '@/shared/ui/molecules/Panel'
import styles from './Accounts.module.css'
import { FundFiguresBlock } from './FundItem'

const m = (value: string): Minor => toMinor(value, BASE_CURRENCY)
const signed = (value: Minor) => `${value < 0n ? '−' : ''}${formatMoney(value)}`

interface FundPanelProps {
  item?: FundReportItem
  links?: FundCategory[]
  error?: string | null
  onEditLinks?: () => void
  onPayCard?: (cardId: number, fundId: number) => void
}

/** A fund's detail: available money, the categories it covers and its view of this period. */
export function FundPanel({ item, links, error, onEditLinks, onPayCard }: FundPanelProps) {
  const period = item?.this_period
  return (
    <Panel
      title="Categorías que cubre"
      aside={
        onEditLinks ? (
          <Button size="sm" onClick={onEditLinks}>
            Editar categorías
          </Button>
        ) : undefined
      }
    >
      {error ? (
        <EmptyState>{error}</EmptyState>
      ) : !links ? (
        <EmptyState>Cargando…</EmptyState>
      ) : links.length === 0 ? (
        <p className={styles.panelNote}>
          Aún no cubre categorías. Vincúlalo a categorías de gasto (por ejemplo, Mercado) para ver cuánto queda
          disponible.
        </p>
      ) : (
        <div className={styles.links}>
          {links.map((link) => (
            <Pill key={link.category_id}>
              {link.name} · desde el {formatDayMonth(link.starts_on)}
            </Pill>
          ))}
        </div>
      )}
      {item ? <FundFiguresBlock item={item} onPayCard={onPayCard} /> : null}
      {period ? (
        <div className={styles.cardKv}>
          <KeyValue label="Disponible al inicio del periodo">{signed(m(period.available_at_start))}</KeyValue>
          <KeyValue label="Aportes del periodo">{signed(m(period.contributions))}</KeyValue>
          <KeyValue label="Gasto del periodo">{signed(m(period.spending))}</KeyValue>
          <KeyValue label="Disponible">{signed(m(period.available))}</KeyValue>
        </div>
      ) : null}
    </Panel>
  )
}
