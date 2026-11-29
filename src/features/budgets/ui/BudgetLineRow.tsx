import type { CSSProperties } from 'react'
import type { BudgetLineStatus } from '@/shared/api/types'
import { cx } from '@/shared/lib/cx'
import { BASE_CURRENCY, formatMoney, formatShort, toMinor } from '@/shared/lib/money'
import { Icon } from '@/shared/ui/atoms/Icon'
import { Input } from '@/shared/ui/atoms/Input'
import { SegmentedControl } from '@/shared/ui/molecules/SegmentedControl'
import { carryText, fundText, overText, paceRatio, spentRatio } from '../model/budget'
import type { LineDraft } from '../model/draft'
import styles from './Budgets.module.css'

const m = (value: string) => toMinor(value, BASE_CURRENCY)

interface BudgetLineRowProps {
  line: BudgetLineStatus
  label: string
  color: string
  /** Opens the line's sheet (behaviour, rollover, remove). */
  onOpen?: () => void
}

/** A budget line: spent of its limit on a track, today's pace (variable lines) and its fund. */
export function BudgetLineRow({ line, label, color, onOpen }: BudgetLineRowProps) {
  const spent = m(line.spent)
  const limit = m(line.limit)
  const pace = paceRatio(line)
  const over = overText(line)
  const fund = fundText(line)
  const carry = carryText(line)
  const valueText = `${formatMoney(spent)} de ${formatMoney(limit)}${
    line.pace_today !== null ? `; ritmo de hoy ${formatMoney(m(line.pace_today))}` : ''
  }`
  return (
    <div className={cx(styles.line, over && styles.over)}>
      <div className={styles.lineHead}>
        <span>
          {onOpen ? (
            <button type="button" className={styles.lineName} onClick={onOpen}>
              {label}
            </button>
          ) : (
            <b>{label}</b>
          )}
          {line.behavior === 'fixed' ? <em className={styles.tag}>fijo</em> : null}
          {line.rollover ? <em className={styles.tag}>arrastre</em> : null}
        </span>
        <span>
          <b>{formatMoney(spent)}</b> <span className="muted">de {formatShort(limit)}</span>
        </span>
      </div>
      <div
        className={styles.track}
        style={{ '--c': color } as CSSProperties}
        role="meter"
        aria-label={`Gastado en ${label}`}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(spentRatio(line) * 100)}
        aria-valuetext={valueText}
      >
        <b style={{ width: `${spentRatio(line) * 100}%` }} />
        {pace !== null ? <u style={{ left: `${pace * 100}%` }} /> : null}
      </div>
      {over ? <p className={styles.overText}>{over}</p> : null}
      {fund ? (
        <p className={styles.fund}>
          <Icon name="jar" size={16} />
          {fund}
        </p>
      ) : null}
      {carry ? <p className={styles.lineNote}>{carry}</p> : null}
    </div>
  )
}

const BEHAVIORS = [
  { value: 'fixed', label: 'Fijo' },
  { value: 'variable', label: 'Variable' },
] as const

interface LineEditorProps {
  row: LineDraft
  label: string
  error?: string
  onChange: (row: LineDraft) => void
}

/** A line in "Editar montos": amount, fixed or variable, and rollover. */
export function LineEditor({ row, label, error, onChange }: LineEditorProps) {
  return (
    <div className={styles.line}>
      <div className={styles.lineHead}>
        <b>{label}</b>
        <Input
          className={styles.amountInput}
          inputMode="numeric"
          autoComplete="off"
          placeholder="0"
          value={row.amount}
          aria-label={`Monto de ${label}`}
          aria-invalid={error ? true : undefined}
          onChange={(event) => onChange({ ...row, amount: event.target.value })}
        />
      </div>
      <div className={styles.editRow}>
        <SegmentedControl
          compact
          label={`Tipo de ${label}`}
          options={BEHAVIORS}
          value={row.behavior}
          onChange={(behavior) => onChange({ ...row, behavior })}
        />
        <label className={styles.check}>
          <input
            type="checkbox"
            checked={row.rollover}
            aria-label={`Arrastre de ${label}`}
            onChange={(event) => onChange({ ...row, rollover: event.target.checked })}
          />
          Arrastre
        </label>
      </div>
      {error ? <p className={styles.rowError}>{error}</p> : null}
    </div>
  )
}
