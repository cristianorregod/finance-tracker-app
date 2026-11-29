import { type FormEvent, useState } from 'react'
import { describeError } from '@/shared/api/errors'
import type { Account, Goal } from '@/shared/api/types'
import { Button } from '@/shared/ui/atoms/Button'
import { Input, Select } from '@/shared/ui/atoms/Input'
import { Field } from '@/shared/ui/molecules/Field'
import { FormError } from '@/shared/ui/molecules/FormError'
import { Sheet, SheetHeader } from '@/shared/ui/molecules/Sheet'
import {
  emptyGoalForm,
  type GoalFormErrors,
  type GoalFormValues,
  goalFormFrom,
  MAX_GOAL_NAME,
  validateGoalForm,
} from '../model/goals'
import styles from './Goals.module.css'

interface GoalSheetProps {
  /** Edits this goal; creates one when absent. */
  goal?: Goal
  accounts: Account[]
  onSubmit: (values: GoalFormValues, currency: string) => Promise<unknown>
  onArchive?: () => Promise<unknown>
  onClose: () => void
}

/** Create or edit a goal: a name, the account that holds the savings, the amount and an optional date. */
export function GoalSheet({ goal, accounts, onSubmit, onArchive, onClose }: GoalSheetProps) {
  const title = goal ? 'Editar meta' : 'Nueva meta'
  const [values, setValues] = useState<GoalFormValues>(() =>
    goal ? goalFormFrom(goal) : emptyGoalForm(accounts.length === 1 ? accounts[0]?.id : undefined),
  )
  const [errors, setErrors] = useState<GoalFormErrors>({})
  const [serverError, setServerError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const account = accounts.find((item) => String(item.id) === values.accountId)
  const currency = account?.currency ?? goal?.currency ?? 'COP'
  const set = <K extends keyof GoalFormValues>(key: K, value: GoalFormValues[K]) =>
    setValues((current) => ({ ...current, [key]: value }))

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
    const found = validateGoalForm(values, currency)
    setErrors(found)
    if (Object.keys(found).length) return
    void run(() => onSubmit(values, currency))
  }

  return (
    <Sheet label={title} onClose={onClose}>
      <SheetHeader onClose={onClose}>
        <h2>{title}</h2>
      </SheetHeader>
      <form onSubmit={submit} noValidate>
        <Field label="Nombre" error={errors.name}>
          <Input
            data-autofocus
            value={values.name}
            maxLength={MAX_GOAL_NAME}
            placeholder="Ahorro hijo"
            autoComplete="off"
            aria-invalid={errors.name ? true : undefined}
            onChange={(event) => set('name', event.target.value)}
          />
        </Field>
        <Field
          label="Cuenta"
          hint="La meta avanza con el saldo de esta cuenta. Cada cuenta lleva una sola meta."
          error={errors.accountId}
        >
          <Select
            value={values.accountId}
            aria-invalid={errors.accountId ? true : undefined}
            onChange={(event) => set('accountId', event.target.value)}
          >
            <option value="">Elige una cuenta…</option>
            {accounts.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name} ({item.currency})
              </option>
            ))}
          </Select>
        </Field>
        <Field label={`Meta en ${currency}`} error={errors.targetAmount}>
          <Input
            inputMode="decimal"
            value={values.targetAmount}
            placeholder="10.000.000"
            autoComplete="off"
            aria-invalid={errors.targetAmount ? true : undefined}
            onChange={(event) => set('targetAmount', event.target.value)}
          />
        </Field>
        <Field label="Fecha" hint="Opcional. Con fecha, calculamos cuánto aportar cada mes." error={errors.targetDate}>
          <Input type="date" value={values.targetDate} onChange={(event) => set('targetDate', event.target.value)} />
        </Field>
        <FormError>{serverError}</FormError>
        <div className={styles.sheetActions}>
          <Button type="submit" variant="primary" size="big" disabled={busy}>
            {goal ? 'Guardar cambios' : 'Crear meta'}
          </Button>
          {onArchive ? (
            <Button variant="danger" disabled={busy} onClick={() => void run(onArchive)}>
              Archivar meta
            </Button>
          ) : null}
        </div>
      </form>
    </Sheet>
  )
}
