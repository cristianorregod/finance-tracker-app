import { type FormEvent, useState } from 'react'
import { describeError } from '@/shared/api/errors'
import type { BudgetLineStatus, LineBehavior, PutBudgetLineBody } from '@/shared/api/types'
import { BASE_CURRENCY, formatAmountInput, formatMoney, formatSigned, parseAmount, toDecimalString, toMinor } from '@/shared/lib/money'
import { Button } from '@/shared/ui/atoms/Button'
import { Input } from '@/shared/ui/atoms/Input'
import { Field, FieldGroup } from '@/shared/ui/molecules/Field'
import { FormError } from '@/shared/ui/molecules/FormError'
import { KeyValue } from '@/shared/ui/molecules/KeyValue'
import { SegmentedControl } from '@/shared/ui/molecules/SegmentedControl'
import { Sheet, SheetHeader } from '@/shared/ui/molecules/Sheet'
import { Toggle } from '@/shared/ui/molecules/Toggle'
import styles from './Budgets.module.css'

const m = (value: string) => toMinor(value, BASE_CURRENCY)

const BEHAVIORS = [
  { value: 'fixed', label: 'Fijo' },
  { value: 'variable', label: 'Variable' },
] as const

interface LineSheetProps {
  line: BudgetLineStatus
  label: string
  onSave: (body: PutBudgetLineBody) => Promise<unknown>
  onRemove: () => Promise<unknown>
  onClose: () => void
}

/** One line in detail (?linea=): its figures, amount, fixed or variable, rollover, remove. */
export function LineSheet({ line, label, onSave, onRemove, onClose }: LineSheetProps) {
  const [amount, setAmount] = useState(formatAmountInput(m(line.amount), BASE_CURRENCY))
  const [behavior, setBehavior] = useState<LineBehavior>(line.behavior)
  const [rollover, setRollover] = useState(line.rollover)
  const [amountError, setAmountError] = useState<string | null>(null)
  const [serverError, setServerError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const remaining = m(line.remaining)

  const run = async (action: () => Promise<unknown>) => {
    setBusy(true)
    setServerError(null)
    try {
      await action()
      onClose()
    } catch (error) {
      setServerError(describeError(error))
    } finally {
      setBusy(false)
    }
  }

  const submit = (event: FormEvent) => {
    event.preventDefault()
    const parsed = parseAmount(amount, BASE_CURRENCY)
    if (parsed === null || parsed <= 0n) {
      setAmountError('Escribe un monto mayor que cero.')
      return
    }
    void run(() => onSave({ amount: toDecimalString(parsed, BASE_CURRENCY), behavior, rollover }))
  }

  return (
    <Sheet label={label} onClose={onClose}>
      <SheetHeader onClose={onClose}>
        <h2>{label}</h2>
      </SheetHeader>
      <div className={styles.sheetFigures}>
        <KeyValue label="Gastado">{formatMoney(m(line.spent))}</KeyValue>
        <KeyValue label="Límite">{formatMoney(m(line.limit))}</KeyValue>
        {m(line.carry) !== 0n ? <KeyValue label="Arrastre">{formatSigned(m(line.carry))}</KeyValue> : null}
        <KeyValue label={remaining < 0n ? 'Excedido' : 'Disponible'}>{formatMoney(remaining)}</KeyValue>
      </div>
      <form onSubmit={submit} noValidate>
        <Field label="Monto planeado" error={amountError}>
          <Input
            data-autofocus
            inputMode="numeric"
            autoComplete="off"
            value={amount}
            aria-invalid={amountError ? true : undefined}
            onChange={(event) => {
              setAmount(event.target.value)
              setAmountError(null)
            }}
          />
        </Field>
        <FieldGroup
          label="Tipo"
          hint="Fijo: se espera completo al inicio (arriendo, cuotas). Variable: se gasta parejo (mercado)."
        >
          <SegmentedControl label="Tipo" options={BEHAVIORS} value={behavior} onChange={setBehavior} />
        </FieldGroup>
        <Toggle checked={rollover} onChange={setRollover}>
          Arrastrar sobrante y exceso al periodo siguiente
        </Toggle>
        <FormError>{serverError}</FormError>
        <div className={styles.sheetActions}>
          <Button type="submit" variant="primary" size="big" disabled={busy}>
            Guardar línea
          </Button>
          <Button variant="danger" disabled={busy} onClick={() => void run(onRemove)}>
            Quitar línea
          </Button>
        </div>
      </form>
    </Sheet>
  )
}
