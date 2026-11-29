import type { CSSProperties } from 'react'
import type { Transaction } from '@/shared/api/types'
import { formatDayWithYear } from '@/shared/lib/dates'
import { BASE_CURRENCY, formatMoney, impliedRate, rateFromEntry, toMinor } from '@/shared/lib/money'
import { cx } from '@/shared/lib/cx'
import { Button } from '@/shared/ui/atoms/Button'
import { Pill } from '@/shared/ui/atoms/Pill'
import { KeyValue } from '@/shared/ui/molecules/KeyValue'
import { SheetHeader } from '@/shared/ui/molecules/Sheet'
import {
  accountName,
  KIND_LABELS,
  type Lookups,
  mainLeg,
  signedAmount,
  SOURCE_LABELS,
  transferLegs,
} from '../model/present'
import styles from './Transactions.module.css'

interface TransactionDetailProps {
  /** One movement, or every member of a split purchase. */
  members: Transaction[]
  lookups: Lookups
  onClose: () => void
  onEdit?: () => void
  onDelete: () => void
}

const MINUS = '−'

export function TransactionDetail({ members, lookups, onClose, onEdit, onDelete }: TransactionDetailProps) {
  const [first] = members
  if (!first) return null
  const split = members.length > 1
  const legs = members.map(mainLeg).filter((leg) => leg !== null)
  const currency = legs[0]?.currency ?? BASE_CURRENCY
  const transfer = first.kind === 'transfer' ? transferLegs(first) : null
  const positive = first.kind === 'income' || first.kind === 'refund'
  const total = transfer ? transfer.from.amount : legs.reduce((sum, leg) => sum + leg.amount, 0n)
  const sign =
    first.kind === 'expense' ? MINUS : first.kind === 'adjustment' ? (signedAmount(first) < 0n ? MINUS : '+') : transfer ? '' : '+'
  const category = first.category_id ? lookups.categories.get(first.category_id) : undefined
  const foreign = !transfer && currency !== BASE_CURRENCY
  const rate = foreign && legs[0] ? rateFromEntry(legs[0].amount, currency, legs[0].base) : null
  const implied =
    transfer && transfer.from.currency !== transfer.to.currency
      ? impliedRate(transfer.from.amount, transfer.from.currency, transfer.to.amount, transfer.to.currency)
      : null
  const editBlocked = split ? 'Elimínala y regístrala de nuevo' : first.kind === 'adjustment' ? 'Los ajustes no se editan' : null

  // Effect on each account, from the ledger entries.
  const effects = members.flatMap((member) =>
    member.entries.map((entry) => ({ key: `${member.id}-${entry.account_id}`, entry })),
  )
  const byAccount = new Map<number, { currency: string; amount: bigint }>()
  for (const { entry } of effects) {
    const current = byAccount.get(entry.account_id) ?? { currency: entry.currency, amount: 0n }
    current.amount += toMinor(entry.amount, entry.currency)
    byAccount.set(entry.account_id, current)
  }

  return (
    <>
      <SheetHeader onClose={onClose}>
        <Pill>
          {KIND_LABELS[first.kind]}
          {split ? ' · compra dividida' : ''}
        </Pill>
      </SheetHeader>
      <p className={cx(styles.big, positive && 'pos')}>
        {sign}
        {formatMoney(total, transfer?.from.currency ?? currency)}
      </p>
      <h2 className={styles.title}>{split ? first.payee || first.description : first.description}</h2>
      <p className="muted">
        {formatDayWithYear(first.occurred_on)}
        {first.payee && !split ? ` · ${first.payee}` : ''} · {SOURCE_LABELS[first.source]}
      </p>

      {split ? (
        <div className={styles.section}>
          <h3>Líneas</h3>
          {members.map((member) => {
            const info = member.category_id ? lookups.categories.get(member.category_id) : undefined
            const leg = mainLeg(member)
            return (
              <KeyValue
                key={member.id}
                label={
                  <>
                    <i className={styles.dot} style={{ '--c': info?.color ?? 'var(--mute)' } as CSSProperties} />
                    {info?.name ?? 'Sin categoría'}
                  </>
                }
              >
                {leg ? formatMoney(leg.amount, leg.currency) : '—'}
              </KeyValue>
            )
          })}
        </div>
      ) : category ? (
        <div className={styles.section}>
          <KeyValue label="Categoría">
            {category.name}
            {category.isGroup ? null : <span className="muted"> · {category.groupName}</span>}
          </KeyValue>
        </div>
      ) : null}

      <div className={styles.section}>
        <h3>Efecto en las cuentas</h3>
        {[...byAccount.entries()].map(([accountId, effect]) => (
          <KeyValue key={accountId} label={accountName(lookups, accountId)}>
            <span className={effect.amount > 0n ? 'pos' : undefined}>
              {effect.amount > 0n ? '+' : MINUS}
              {formatMoney(effect.amount, effect.currency)}
            </span>
          </KeyValue>
        ))}
        {rate !== null ? (
          <p className={styles.note}>
            Equivale a {formatMoney(legs.reduce((sum, leg) => sum + leg.base, 0n))} con la TRM de {formatMoney(rate)}.
            Ese valor queda fijo para los reportes.
          </p>
        ) : null}
        {implied !== null ? <p className={styles.note}>Tasa implícita: {formatMoney(implied)} por dólar.</p> : null}
        {first.notes ? <p className={styles.note}>{first.notes}</p> : null}
      </div>

      <div className={styles.acts}>
        {onEdit ? (
          <Button onClick={onEdit} disabled={Boolean(editBlocked)} title={editBlocked ?? undefined}>
            Editar
          </Button>
        ) : (
          <span />
        )}
        <Button variant="danger" onClick={onDelete}>
          {split ? 'Eliminar compra' : 'Eliminar'}
        </Button>
      </div>
    </>
  )
}
